'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Gamepad2,
  List,
  LocateFixed,
  Navigation2,
  Radio,
  VolumeX,
} from 'lucide-react';
import {
  assetUrl,
  ATTENDEE_SPAWN,
  BOOTH_SPECS,
  BoothSpec,
} from '@/lib/expo-data';
import {
  findNearestBooth,
  simulateCrowdPositions,
  Vec2,
} from '@/lib/navigation';
import {
  RADIO_SCHEDULE_CONFIG,
  RADIO_SPOTS,
  RadioSpot,
  selectNextRadioSpot,
} from '@/lib/radio-schedule';
import {
  CameraMode,
  ExpoCanvas,
  ExpoCanvasHandle,
  LiveTelemetry,
} from '@/components/ExpoCanvas';
import { LiveNavMap } from '@/components/LiveNavMap';
import { BoothDrawer } from '@/components/BoothDrawer';
import { DirectoryModal } from '@/components/DirectoryModal';
import { NavigationHud } from '@/components/NavigationHud';
import { ExpoRadioBanner } from '@/components/ExpoRadioBanner';

export function ExpoShell() {
  const canvasRef = useRef<ExpoCanvasHandle | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpotIdRef = useRef<string | null>(null);
  const radioClearTimerRef = useRef<number | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraMode>('first-person');
  const [selectedBoothId, setSelectedBoothId] = useState<string | null>(null);
  const [drawerBoothId, setDrawerBoothId] = useState<string | null>(null);
  const [activeDemoBoothId, setActiveDemoBoothId] = useState<string | null>(null);
  const [visitedIds, setVisitedIds] = useState<string[]>([]);
  const [bookmarkedSessionIds, setBookmarkedSessionIds] = useState<string[]>([]);
  const [submittedCardBoothIds, setSubmittedCardBoothIds] = useState<string[]>([]);

  const [mapExpanded, setMapExpanded] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Requested defaults: Walk Pad ON, Radio ON, Navigation HUD OFF
  const [showWalkPad, setShowWalkPad] = useState(true);
  const [showNavHud, setShowNavHud] = useState(false);
  const [radioEnabled, setRadioEnabled] = useState<boolean>(
    RADIO_SCHEDULE_CONFIG.defaultEnabled
  );
  const [activeRadioSpot, setActiveRadioSpot] = useState<RadioSpot | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const [joystickVector, setJoystickVector] = useState<Vec2>({ x: 0, z: 0 });

  const [telemetry, setTelemetry] = useState<LiveTelemetry>(() => ({
    attendee: {
      x: ATTENDEE_SPAWN.x,
      z: ATTENDEE_SPAWN.z,
      yaw: ATTENDEE_SPAWN.yaw,
    },
    remainingDistance: 0,
    activePath: [],
    crowd: simulateCrowdPositions(0, BOOTH_SPECS, 24),
  }));

  const drawerBooth: BoothSpec | null = useMemo(
    () => BOOTH_SPECS.find((b) => b.id === drawerBoothId) ?? null,
    [drawerBoothId]
  );

  const nearbyBooth: BoothSpec | null = useMemo(
    () => findNearestBooth(telemetry.attendee, BOOTH_SPECS, 3.2),
    [telemetry.attendee]
  );

  const stopAudioPlayback = useCallback(() => {
    if (radioClearTimerRef.current !== null) {
      window.clearTimeout(radioClearTimerRef.current);
      radioClearTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, []);

  const handleToggleRadio = useCallback(() => {
    setRadioEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopAudioPlayback();
        setActiveRadioSpot(null);
        setAudioBlocked(false);
      }
      return next;
    });
  }, [stopAudioPlayback]);

  const triggerRadioAnnouncement = useCallback(() => {
    const spot = selectNextRadioSpot(RADIO_SPOTS, lastSpotIdRef.current);
    if (!spot) return;

    lastSpotIdRef.current = spot.id;
    setActiveRadioSpot(spot);

    if (radioClearTimerRef.current !== null) {
      window.clearTimeout(radioClearTimerRef.current);
      radioClearTimerRef.current = null;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.preload = 'auto';
    }
    const audio = audioRef.current;
    audio.src = assetUrl(spot.audioSrc);
    audio.onended = () => {
      setActiveRadioSpot((curr) => (curr?.id === spot.id ? null : curr));
    };

    const scheduleFallbackClear = () => {
      if (radioClearTimerRef.current !== null) {
        window.clearTimeout(radioClearTimerRef.current);
      }
      radioClearTimerRef.current = window.setTimeout(() => {
        setActiveRadioSpot((curr) => (curr?.id === spot.id ? null : curr));
      }, spot.fallbackDurationMs);
    };

    audio
      .play()
      .then(() => {
        setAudioBlocked(false);
        scheduleFallbackClear();
      })
      .catch(() => {
        setAudioBlocked(true);
        scheduleFallbackClear();
      });
  }, []);

  // Fixed-period Exhibition Radio scheduler
  useEffect(() => {
    if (!radioEnabled) {
      return;
    }

    const initialTimer = window.setTimeout(() => {
      triggerRadioAnnouncement();
    }, RADIO_SCHEDULE_CONFIG.initialDelayMs);

    const intervalTimer = window.setInterval(() => {
      triggerRadioAnnouncement();
    }, RADIO_SCHEDULE_CONFIG.intervalMs);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
      stopAudioPlayback();
    };
  }, [radioEnabled, stopAudioPlayback, triggerRadioAnnouncement]);

  const handleUnlockAudio = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current
      .play()
      .then(() => setAudioBlocked(false))
      .catch(() => {});
  }, []);

  // Keyboard shortcuts (H = collapse dock, M = live map)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        setMapExpanded((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSelectBoothFromCanvas = useCallback((boothId: string) => {
    setSelectedBoothId(boothId);
    setDrawerBoothId(boothId);
  }, []);

  const handleArriveAtBooth = useCallback((boothId: string) => {
    setSelectedBoothId(boothId);
    setDrawerBoothId(boothId);
    setVisitedIds((prev) => (prev.includes(boothId) ? prev : [...prev, boothId]));
  }, []);

  const handleWalkToBooth = useCallback((boothId: string) => {
    setSelectedBoothId(boothId);
    canvasRef.current?.walkToBooth(boothId);
  }, []);

  const handleTeleportToBooth = useCallback((boothId: string) => {
    setSelectedBoothId(boothId);
    setDrawerBoothId(boothId);
    setVisitedIds((prev) => (prev.includes(boothId) ? prev : [...prev, boothId]));
    canvasRef.current?.teleportToBooth(boothId);
  }, []);

  const handleWalkToFloorPoint = useCallback((x: number, z: number) => {
    canvasRef.current?.walkToPoint(x, z);
  }, []);

  const handleToggleDemo = useCallback((boothId: string) => {
    setActiveDemoBoothId((prev) => (prev === boothId ? null : boothId));
  }, []);

  const handleToggleVisited = useCallback((boothId: string) => {
    setVisitedIds((prev) =>
      prev.includes(boothId)
        ? prev.filter((id) => id !== boothId)
        : [...prev, boothId]
    );
  }, []);

  const handleToggleBookmark = useCallback((sessionId: string) => {
    setBookmarkedSessionIds((prev) =>
      prev.includes(sessionId)
        ? prev.filter((id) => id !== sessionId)
        : [...prev, sessionId]
    );
  }, []);

  const handleSubmitCard = useCallback((boothId: string) => {
    setSubmittedCardBoothIds((prev) =>
      prev.includes(boothId) ? prev : [...prev, boothId]
    );
  }, []);

  const bindPadButton = (vx: number, vz: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      setJoystickVector({ x: vx, z: vz });
    },
    onPointerUp: () => setJoystickVector({ x: 0, z: 0 }),
    onPointerLeave: () => setJoystickVector({ x: 0, z: 0 }),
    onPointerCancel: () => setJoystickVector({ x: 0, z: 0 }),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#EEF1F5]"
      data-state={drawerBooth ? 'booth-open' : mapExpanded ? 'map-open' : 'exploring'}
      data-camera-mode={cameraMode}
      data-walk-pad={showWalkPad ? 'on' : 'off'}
      data-hud={showNavHud ? 'on' : 'off'}
      data-radio={radioEnabled ? 'on' : 'off'}
    >
      {/* Full-Viewport 3D Exhibition Canvas (No Header for maximum vertical FOV) */}
      <main className="h-full w-full">
        <ExpoCanvas
          ref={canvasRef}
          cameraMode={cameraMode}
          selectedBoothId={selectedBoothId}
          activeDemoBoothId={activeDemoBoothId}
          joystickVector={joystickVector}
          onSelectBooth={handleSelectBoothFromCanvas}
          onArriveAtBooth={handleArriveAtBooth}
          onTelemetry={setTelemetry}
        />
      </main>

      {/* Optional Navigation Telemetry HUD (Default OFF, toggled from Deck) */}
      {showNavHud && !mapExpanded && !drawerBooth && !directoryOpen && (
        <NavigationHud
          attendee={telemetry.attendee}
          remainingDistance={telemetry.remainingDistance}
          activePath={telemetry.activePath}
        />
      )}

      {/* Exhibition Radio On-Air Visual Indicator during announcements */}
      {radioEnabled && !mapExpanded && !directoryOpen && (
        <ExpoRadioBanner
          spot={activeRadioSpot}
          audioBlocked={audioBlocked}
          hudVisible={showNavHud && !drawerBooth}
          onUnlockAudio={handleUnlockAudio}
          onOpenBooth={(boothId) => {
            setSelectedBoothId(boothId);
            setDrawerBoothId(boothId);
          }}
        />
      )}

      {/* Proximity Action Prompt when standing near a booth entrance */}
      {nearbyBooth && !drawerBooth && !mapExpanded && !directoryOpen && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 ${
            activeRadioSpot
              ? showNavHud
                ? 'top-[138px] sm:top-20'
                : 'top-20'
              : showNavHud
                ? 'top-[76px] sm:top-4'
                : 'top-3 sm:top-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setSelectedBoothId(nearbyBooth.id);
              setDrawerBoothId(nearbyBooth.id);
            }}
            className="pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white/92 px-4 py-2 text-xs font-semibold text-slate-900 shadow-md transition-transform active:scale-[0.98]"
          >
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: nearbyBooth.accentHex }}
              aria-hidden="true"
            />
            <span className="font-mono">{nearbyBooth.code}</span>
            <span>{nearbyBooth.name}</span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-700">Open Booth</span>
          </button>
        </div>
      )}

      {/* Translucent Glass Thumb Walk Pad (Default ON, subtle low-attention glass surface) */}
      {showWalkPad && !dockCollapsed && !mapExpanded && !drawerBooth && (
        <div
          role="group"
          aria-label="Virtual Walk Pad"
          onContextMenu={(e) => e.preventDefault()}
          className="pointer-events-auto fixed bottom-[90px] left-3 z-20 grid grid-cols-3 gap-1 rounded-2xl border border-white/55 bg-white/25 p-1.5 shadow-sm backdrop-blur-md select-none touch-none sm:bottom-24 sm:left-5"
        >
          <div />
          <button
            type="button"
            aria-label="Walk forward"
            {...bindPadButton(0, -1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/45 bg-white/40 text-slate-800/85 transition-colors hover:bg-white/65 active:bg-sky-600/85 active:text-white sm:h-11 sm:w-11"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Walk left"
            {...bindPadButton(-1, 0)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/45 bg-white/40 text-slate-800/85 transition-colors hover:bg-white/65 active:bg-sky-600/85 active:text-white sm:h-11 sm:w-11"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Walk backward"
            {...bindPadButton(0, 1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/45 bg-white/40 text-slate-800/85 transition-colors hover:bg-white/65 active:bg-sky-600/85 active:text-white sm:h-11 sm:w-11"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Walk right"
            {...bindPadButton(1, 0)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/45 bg-white/40 text-slate-800/85 transition-colors hover:bg-white/65 active:bg-sky-600/85 active:text-white sm:h-11 sm:w-11"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Clickable Compact Live Radar Mini-Map (Bottom-Right above deck) */}
      {!dockCollapsed && !mapExpanded && !drawerBooth && (
        <div className="pointer-events-none fixed right-3 bottom-[90px] z-20 sm:right-5 sm:bottom-24">
          <LiveNavMap
            attendee={telemetry.attendee}
            activePath={telemetry.activePath}
            remainingDistance={telemetry.remainingDistance}
            crowd={telemetry.crowd}
            selectedBoothId={selectedBoothId}
            visitedIds={visitedIds}
            expanded={false}
            onToggleExpand={setMapExpanded}
            onSelectBooth={setSelectedBoothId}
            onWalkToBooth={handleWalkToBooth}
            onTeleportToBooth={handleTeleportToBooth}
            onWalkToFloorPoint={handleWalkToFloorPoint}
          />
        </div>
      )}

      {/* Expanded Live Floor Plan Overlay */}
      {mapExpanded && (
        <LiveNavMap
          attendee={telemetry.attendee}
          activePath={telemetry.activePath}
          remainingDistance={telemetry.remainingDistance}
          crowd={telemetry.crowd}
          selectedBoothId={selectedBoothId}
          visitedIds={visitedIds}
          expanded={true}
          onToggleExpand={setMapExpanded}
          onSelectBooth={setSelectedBoothId}
          onWalkToBooth={handleWalkToBooth}
          onTeleportToBooth={handleTeleportToBooth}
          onWalkToFloorPoint={handleWalkToFloorPoint}
        />
      )}

      {/* Unified Collapsible Bottom Control Deck (No Live Map button; includes Directory, Walk Pad toggle, HUD toggle, Radio toggle) */}
      <div
        className={`pointer-events-none fixed right-0 bottom-2 left-0 z-20 flex flex-col items-center px-2 transition-transform duration-200 sm:px-3 ${
          dockCollapsed ? 'translate-y-[calc(100%-32px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-expanded={!dockCollapsed}
          className="pointer-events-auto mb-1 flex h-7 items-center gap-1 rounded-t-lg border border-b-0 border-slate-200 bg-white/95 px-3 text-[11px] font-semibold text-slate-600 shadow-sm hover:text-slate-900"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Show Controls
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide Controls
            </>
          )}
        </button>

        <nav
          aria-label="Exhibition Controls"
          className="pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-0.5 rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-lg sm:gap-1.5 sm:p-1.5"
        >
          {/* Camera Mode Toggle: First-Person Walk vs 3D Overview */}
          <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setCameraMode('first-person')}
              aria-pressed={cameraMode === 'first-person'}
              aria-label="First-person walk view"
              className={`flex min-h-[40px] items-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap sm:min-h-[42px] sm:px-3 sm:text-xs ${
                cameraMode === 'first-person'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="h-3.5 w-3.5 text-sky-600" />
              Walk
            </button>
            <button
              type="button"
              onClick={() => setCameraMode('overview')}
              aria-pressed={cameraMode === 'overview'}
              aria-label="Overhead hall overview"
              className={`flex min-h-[40px] items-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap sm:min-h-[42px] sm:px-3 sm:text-xs ${
                cameraMode === 'overview'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-slate-600" />
              <span className="sm:hidden">3D</span>
              <span className="hidden sm:inline">Overview</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            {/* Directory Button (Moved from removed header into deck) */}
            <button
              type="button"
              onClick={() => setDirectoryOpen(true)}
              aria-label="Open exhibitor directory"
              className="flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap sm:min-h-[42px] sm:px-3 sm:text-xs"
            >
              <List className="h-3.5 w-3.5" />
              <span className="sm:hidden">Dir</span>
              <span className="hidden sm:inline">Directory</span>
            </button>

            {/* Walk Pad Toggle Switch (Default ON, explicit switch UI so users recognize toggle state) */}
            <button
              type="button"
              role="switch"
              aria-checked={showWalkPad}
              aria-label="Toggle walk pad"
              onClick={() => setShowWalkPad((v) => !v)}
              className={`flex min-h-[40px] items-center gap-1 rounded-xl border px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap sm:min-h-[42px] sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                showWalkPad
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Gamepad2 className="hidden h-3.5 w-3.5 sm:inline" />
              <span>Pad</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors sm:h-4 sm:w-7 ${
                  showWalkPad ? 'bg-sky-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full bg-white shadow-xs transition-transform sm:h-3 sm:w-3 ${
                    showWalkPad ? 'translate-x-3 sm:translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            {/* Navigation HUD Toggle (Default OFF) */}
            <button
              type="button"
              role="switch"
              aria-checked={showNavHud}
              aria-label="Toggle navigation HUD"
              onClick={() => setShowNavHud((v) => !v)}
              className={`flex min-h-[40px] items-center gap-1 rounded-xl border px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap sm:min-h-[42px] sm:px-2.5 sm:text-xs ${
                showNavHud
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Navigation2 className="h-3.5 w-3.5" />
              <span>HUD</span>
            </button>

            {/* Exhibition Radio Toggle (Default ON) */}
            <button
              type="button"
              role="switch"
              aria-checked={radioEnabled}
              aria-label="Toggle exhibition radio"
              onClick={handleToggleRadio}
              className={`flex min-h-[40px] items-center gap-1 rounded-xl border px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap sm:min-h-[42px] sm:px-2.5 sm:text-xs ${
                radioEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
              }`}
            >
              {radioEnabled ? (
                <Radio className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Radio</span>
            </button>

            {/* Recenter View */}
            <button
              type="button"
              onClick={() => {
                canvasRef.current?.resetCameraToAttendee();
              }}
              aria-label="Recenter camera view"
              className="flex min-h-[40px] min-w-[34px] items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 sm:min-h-[42px] sm:min-w-[42px]"
            >
              <LocateFixed className="h-4 w-4" />
            </button>
          </div>
        </nav>
      </div>

      {/* Interactive Booth Bottom Sheet */}
      <BoothDrawer
        booth={drawerBooth}
        isVisited={drawerBooth ? visitedIds.includes(drawerBooth.id) : false}
        isDemoActive={
          drawerBooth ? activeDemoBoothId === drawerBooth.id : false
        }
        bookmarkedSessionIds={bookmarkedSessionIds}
        submittedCardBoothIds={submittedCardBoothIds}
        onClose={() => setDrawerBoothId(null)}
        onWalkHere={handleWalkToBooth}
        onTeleportHere={handleTeleportToBooth}
        onToggleDemo={handleToggleDemo}
        onToggleVisited={handleToggleVisited}
        onToggleBookmark={handleToggleBookmark}
        onSubmitCard={handleSubmitCard}
      />

      {/* Exhibitor Directory & Saved Itinerary Modal */}
      <DirectoryModal
        open={directoryOpen}
        attendeePos={telemetry.attendee}
        visitedIds={visitedIds}
        bookmarkedSessionIds={bookmarkedSessionIds}
        onClose={() => setDirectoryOpen(false)}
        onWalkToBooth={handleWalkToBooth}
        onOpenBoothDetails={(boothId) => {
          setSelectedBoothId(boothId);
          setDrawerBoothId(boothId);
        }}
      />
    </div>
  );
}
