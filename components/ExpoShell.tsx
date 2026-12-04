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
  Map as MapIcon,
} from 'lucide-react';
import { ATTENDEE_SPAWN, BOOTH_SPECS, BoothSpec } from '@/lib/expo-data';
import { findNearestBooth, simulateCrowdPositions, Vec2 } from '@/lib/navigation';
import {
  CameraMode,
  ExpoCanvas,
  ExpoCanvasHandle,
  LiveTelemetry,
} from '@/components/ExpoCanvas';
import { LiveNavMap } from '@/components/LiveNavMap';
import { BoothDrawer } from '@/components/BoothDrawer';
import { DirectoryModal } from '@/components/DirectoryModal';

export function ExpoShell() {
  const canvasRef = useRef<ExpoCanvasHandle | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [selectedBoothId, setSelectedBoothId] = useState<string | null>(null);
  const [drawerBoothId, setDrawerBoothId] = useState<string | null>(null);
  const [activeDemoBoothId, setActiveDemoBoothId] = useState<string | null>(null);
  const [visitedIds, setVisitedIds] = useState<string[]>([]);
  const [bookmarkedSessionIds, setBookmarkedSessionIds] = useState<string[]>([]);
  const [submittedCardBoothIds, setSubmittedCardBoothIds] = useState<string[]>([]);

  const [mapExpanded, setMapExpanded] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showWalkPad, setShowWalkPad] = useState(false);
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
    setCameraMode('follow');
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
    onPointerDown: () => setJoystickVector({ x: vx, z: vz }),
    onPointerUp: () => setJoystickVector({ x: 0, z: 0 }),
    onPointerLeave: () => setJoystickVector({ x: 0, z: 0 }),
    onPointerCancel: () => setJoystickVector({ x: 0, z: 0 }),
  });

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#EEF1F5]"
      data-state={drawerBooth ? 'booth-open' : mapExpanded ? 'map-open' : 'exploring'}
    >
      {/* Full-Viewport 3D Exhibition Canvas */}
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

      {/* Top Bar (Compact 3-zone header, <=48px) */}
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex h-12 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 sm:px-6">
        <span className="pointer-events-auto font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Forma Expo 2026
        </span>

        <div className="hidden items-center gap-4 text-xs font-medium text-slate-600 md:flex">
          <span className="tabular-nums">
            {visitedIds.length} / {BOOTH_SPECS.length} Booths Visited
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {bookmarkedSessionIds.length} Saved Sessions
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-600 tabular-nums md:hidden">
            {visitedIds.length}/{BOOTH_SPECS.length} Visited
          </span>
          <button
            type="button"
            onClick={() => setDirectoryOpen(true)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <List className="h-3.5 w-3.5" />
            Directory
          </button>
        </div>
      </header>

      {/* Proximity Action Prompt when standing near a booth entrance */}
      {nearbyBooth && !drawerBooth && !mapExpanded && !directoryOpen && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            onClick={() => {
              setSelectedBoothId(nearbyBooth.id);
              setDrawerBoothId(nearbyBooth.id);
            }}
            className="pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-2 text-xs font-semibold text-slate-900 shadow-md transition-transform active:scale-[0.98]"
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

      {/* Optional Mobile Thumb Walk D-Pad (Bottom-Left) */}
      {showWalkPad && !dockCollapsed && !mapExpanded && !drawerBooth && (
        <div
          aria-label="Virtual Walk Pad"
          className="pointer-events-auto fixed bottom-20 left-3 z-20 grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-lg sm:left-5"
        >
          <div />
          <button
            type="button"
            aria-label="Walk forward"
            {...bindPadButton(0, -1)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-800 active:bg-sky-600 active:text-white"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Walk left"
            {...bindPadButton(-1, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-800 active:bg-sky-600 active:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Walk backward"
            {...bindPadButton(0, 1)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-800 active:bg-sky-600 active:text-white"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Walk right"
            {...bindPadButton(1, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-800 active:bg-sky-600 active:text-white"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Compact Live Radar Mini-Map (Bottom-Right above dock) */}
      {!dockCollapsed && !mapExpanded && !drawerBooth && (
        <div className="pointer-events-none fixed right-3 bottom-20 z-20 sm:right-5">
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

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`pointer-events-none fixed right-0 bottom-2 left-0 z-20 flex flex-col items-center px-3 transition-transform duration-200 ${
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
          className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-1 rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-lg sm:p-1.5"
        >
          {/* Camera Mode Toggle */}
          <div className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => setCameraMode('follow')}
              aria-pressed={cameraMode === 'follow'}
              className={`flex min-h-[42px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:gap-1.5 sm:px-3 ${
                cameraMode === 'follow'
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
              className={`flex min-h-[42px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:gap-1.5 sm:px-3 ${
                cameraMode === 'overview'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-slate-600" />
              Overview
            </button>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => setMapExpanded(true)}
              className="flex min-h-[42px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap sm:gap-1.5 sm:px-3"
            >
              <MapIcon className="h-4 w-4 text-sky-600" />
              Live Map
            </button>

            <button
              type="button"
              onClick={() => setShowWalkPad((v) => !v)}
              aria-pressed={showWalkPad}
              aria-label="Toggle thumb walk pad"
              className={`flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:px-2.5 ${
                showWalkPad
                  ? 'bg-sky-50 text-sky-700'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
              <span className="hidden sm:inline">Walk Pad</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCameraMode('follow');
                canvasRef.current?.resetCameraToAttendee();
              }}
              aria-label="Recenter camera on attendee"
              className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100"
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
