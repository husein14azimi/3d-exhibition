'use client';

import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  FileText,
  Layers,
  MonitorPlay,
  Navigation,
  Play,
  Square,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { BoothSpec } from '@/lib/expo-data';

interface BoothDrawerProps {
  booth: BoothSpec | null;
  isVisited: boolean;
  isDemoActive: boolean;
  bookmarkedSessionIds: string[];
  submittedCardBoothIds: string[];
  onClose: () => void;
  onWalkHere: (boothId: string) => void;
  onTeleportHere: (boothId: string) => void;
  onToggleDemo: (boothId: string) => void;
  onToggleVisited: (boothId: string) => void;
  onToggleBookmark: (sessionId: string) => void;
  onSubmitCard: (
    boothId: string,
    payload: { name: string; email: string; note: string }
  ) => void;
}

type DrawerTab = 'overview' | 'schedule' | 'connect';

export function BoothDrawer({
  booth,
  isVisited,
  isDemoActive,
  bookmarkedSessionIds,
  submittedCardBoothIds,
  onClose,
  onWalkHere,
  onTeleportHere,
  onToggleDemo,
  onToggleVisited,
  onToggleBookmark,
  onSubmitCard,
}: BoothDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('overview');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [showSpecSheet, setShowSpecSheet] = useState(false);

  if (!booth) return null;

  const hasSubmittedCard = submittedCardBoothIds.includes(booth.id);

  const handleCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid work email address.');
      return;
    }
    setFormError(null);
    onSubmitCard(booth.id, {
      name: trimmedName,
      email: trimmedEmail,
      note: note.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-label={`${booth.name} booth details`}
      className="pointer-events-auto fixed inset-0 z-30 flex items-end justify-center bg-slate-900/35 sm:items-end sm:justify-start sm:bg-transparent sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[78dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[82dvh] sm:w-[420px] sm:rounded-2xl"
      >
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-300" />
        </div>

        {/* Booth Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 pt-2 pb-3 sm:pt-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: booth.accentHex }}
                aria-hidden="true"
              />
              <span className="font-mono font-semibold text-slate-900">
                {booth.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{booth.zone}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Users className="h-3.5 w-3.5" />
                {booth.baseCrowd} here
              </span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
              {booth.name}
            </h2>
            <p className="text-xs text-slate-600">{booth.tagline}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${booth.name} panel`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation & Check-in Action Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              onWalkHere(booth.id);
              onClose();
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
          >
            <Navigation className="h-3.5 w-3.5" />
            Walk Here
          </button>
          <button
            type="button"
            onClick={() => onTeleportHere(booth.id)}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100"
          >
            <Zap className="h-3.5 w-3.5 text-slate-600" />
            Teleport
          </button>
          <button
            type="button"
            onClick={() => onToggleVisited(booth.id)}
            aria-pressed={isVisited}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              isVisited
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            {isVisited ? 'Visited' : 'Check In'}
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="border-b border-slate-200 px-5 py-2">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {(['overview', 'schedule', 'connect'] as DrawerTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  tab === t
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === 'overview' && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-700">
                {booth.description}
              </p>

              {/* Interactive 3D Booth Trigger */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Interactive 3D Exhibit
                    </p>
                    <p className="text-xs text-slate-500">
                      {isDemoActive
                        ? 'Centerpiece animation running in 3D hall'
                        : 'Activate sculpture motion & spotlight'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleDemo(booth.id)}
                    className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isDemoActive
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {isDemoActive ? (
                      <>
                        <Square className="h-3.5 w-3.5" />
                        Stop Demo
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        {booth.demoLabel}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Inner Sub-Booths for Exhibition-Within-Exhibition Pavilions */}
              {booth.subBooths && booth.subBooths.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Layers className="h-3.5 w-3.5 text-slate-500" />
                    Sub-Booths Inside {booth.code} ({booth.subBooths.length})
                  </h3>
                  <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {booth.subBooths.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span
                              className="inline-block h-2 w-2 rounded-sm"
                              style={{ backgroundColor: sub.accentHex }}
                              aria-hidden="true"
                            />
                            <span className="font-mono font-semibold text-slate-900">
                              {sub.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-slate-800">
                              {sub.name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {sub.specialty}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Installed Signage & Video Displays */}
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <MonitorPlay className="h-3.5 w-3.5 text-slate-500" />
                  Installed Banners & Screens
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {booth.banners.map((b) => b.label).join(' · ')}
                  {!booth.banners.some(
                    (b) =>
                      b.kind === 'backwall_full' ||
                      b.kind === 'backwall_center' ||
                      b.kind === 'video_wall'
                  ) && (
                    <span>
                      {' '}
                      ·{' '}
                      {booth.hasBackWall
                        ? 'Unbranded architectural rear wall'
                        : 'Open island perimeter (no rear wall)'}
                    </span>
                  )}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-900">
                  Exhibition Highlights
                </h3>
                <ul className="mt-2 space-y-2 border-t border-slate-100 pt-2">
                  {booth.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-sm text-slate-700"
                    >
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: booth.accentHex }}
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {tab === 'schedule' && (
            <div className="space-y-3">
              {booth.sessions.map((session) => {
                const isSaved = bookmarkedSessionIds.includes(session.id);
                return (
                  <div
                    key={session.id}
                    className="rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700 tabular-nums">
                        {session.time}
                      </span>
                      {session.isLive && (
                        <span className="font-semibold text-rose-600">
                          Live Session
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 font-display text-sm font-semibold text-slate-900">
                      {session.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {session.speaker}
                    </p>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(session.id)}
                      aria-pressed={isSaved}
                      className={`mt-3 flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isSaved
                          ? 'border-sky-600 bg-sky-50 text-sky-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {isSaved ? 'Saved to Itinerary' : 'Bookmark Session'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'connect' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="h-4 w-4 text-slate-500" />
                    Technical Spec Sheet
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSpecSheet((v) => !v)}
                    className="min-h-[38px] rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {showSpecSheet ? 'Hide Specs' : 'View Specs'}
                  </button>
                </div>
                {showSpecSheet && (
                  <p className="mt-2.5 border-t border-slate-100 pt-2.5 font-mono text-xs leading-relaxed text-slate-700">
                    {booth.specSummary}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Leave Digital Business Card
                </h3>
                {hasSubmittedCard ? (
                  <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    Card shared with {booth.name}. Their team will follow up
                    with full documentation.
                  </div>
                ) : (
                  <form onSubmit={handleCardSubmit} className="mt-3 space-y-3" noValidate>
                    <div>
                      <label
                        htmlFor="card-name"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Full Name
                      </label>
                      <input
                        id="card-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Jordan Patel"
                        className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="card-email"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Work Email
                      </label>
                      <input
                        id="card-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="jordan@company.com"
                        className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="card-note"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Topic or Question (Optional)
                      </label>
                      <input
                        id="card-note"
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Interested in Q3 pilot integration"
                        className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus-visible:outline-none"
                      />
                    </div>
                    {formError && (
                      <p role="alert" className="text-xs font-medium text-rose-600">
                        {formError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                    >
                      Share Card with Exhibitor
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
