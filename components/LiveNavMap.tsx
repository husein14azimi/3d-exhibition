'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Maximize2,
  Navigation,
  X,
  Zap,
} from 'lucide-react';
import {
  BOOTH_SPECS,
  BoothSpec,
  EXPO_ZONES,
  ExpoZone,
  HALL_BOUNDS,
} from '@/lib/expo-data';
import {
  CrowdAgentState,
  formatDistanceAndEta,
  Vec2,
} from '@/lib/navigation';

interface LiveNavMapProps {
  attendee: { x: number; z: number; yaw: number };
  activePath: Vec2[];
  remainingDistance: number;
  crowd: CrowdAgentState[];
  selectedBoothId: string | null;
  visitedIds: string[];
  expanded: boolean;
  onToggleExpand: (open: boolean) => void;
  onSelectBooth: (boothId: string) => void;
  onWalkToBooth: (boothId: string) => void;
  onTeleportToBooth: (boothId: string) => void;
  onWalkToFloorPoint: (x: number, z: number) => void;
}

const SVG_W = 520;
const SVG_H = 440;

function toSvgX(worldX: number): number {
  const norm =
    (worldX - HALL_BOUNDS.minX) / (HALL_BOUNDS.maxX - HALL_BOUNDS.minX);
  return 20 + norm * (SVG_W - 40);
}

function toSvgY(worldZ: number): number {
  const norm =
    (worldZ - HALL_BOUNDS.minZ) / (HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ);
  return 20 + norm * (SVG_H - 40);
}

export function LiveNavMap({
  attendee,
  activePath,
  remainingDistance,
  crowd,
  selectedBoothId,
  visitedIds,
  expanded,
  onToggleExpand,
  onSelectBooth,
  onWalkToBooth,
  onTeleportToBooth,
  onWalkToFloorPoint,
}: LiveNavMapProps) {
  const [zoneFilter, setZoneFilter] = useState<ExpoZone | 'All'>('All');

  const filteredBooths = useMemo(() => {
    if (zoneFilter === 'All') return BOOTH_SPECS;
    return BOOTH_SPECS.filter((b) => b.zone === zoneFilter);
  }, [zoneFilter]);

  const activeBooth: BoothSpec | undefined = useMemo(
    () => BOOTH_SPECS.find((b) => b.id === selectedBoothId),
    [selectedBoothId]
  );

  const pathPointsAttr = useMemo(
    () => activePath.map((p) => `${toSvgX(p.x)},${toSvgY(p.z)}`).join(' '),
    [activePath]
  );

  const attX = toSvgX(attendee.x);
  const attY = toSvgY(attendee.z);
  // yaw = 0 faces -Z (upward on map), positive yaw rotates CCW
  const headingDeg = (-attendee.yaw * 180) / Math.PI;
  const { distanceLabel, etaLabel } = formatDistanceAndEta(remainingDistance);

  const handleMapFloorClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const py = ((e.clientY - rect.top) / rect.height) * SVG_H;
    const normX = Math.max(0, Math.min(1, (px - 20) / (SVG_W - 40)));
    const normZ = Math.max(0, Math.min(1, (py - 20) / (SVG_H - 40)));
    const worldX =
      HALL_BOUNDS.minX + normX * (HALL_BOUNDS.maxX - HALL_BOUNDS.minX);
    const worldZ =
      HALL_BOUNDS.minZ + normZ * (HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ);
    onWalkToFloorPoint(worldX, worldZ);
  };

  if (!expanded) {
    // Compact Live Radar docked cleanly in bottom-right above control bar
    return (
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        {activePath.length > 1 && (
          <div className="rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm tabular-nums">
            {distanceLabel} <span aria-hidden="true">·</span> {etaLabel}
          </div>
        )}
        <button
          type="button"
          onClick={() => onToggleExpand(true)}
          aria-label="Expand live navigation map"
          className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-md transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          <div className="mb-1 flex items-center justify-between px-1 text-[11px] font-semibold text-slate-700">
            <span className="flex items-center gap-1">
              <Compass className="h-3 w-3 text-sky-600" />
              Live Map
            </span>
            <Maximize2 className="h-3 w-3 text-slate-400 group-hover:text-slate-700" />
          </div>
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="h-20 w-24 rounded-lg bg-slate-100 sm:h-24 sm:w-28"
            aria-hidden="true"
          >
            {/* Central promenade */}
            <rect
              x={toSvgX(-3.2)}
              y={toSvgY(-10)}
              width={toSvgX(3.2) - toSvgX(-3.2)}
              height={toSvgY(19) - toSvgY(-10)}
              fill="#E2E8F0"
              rx={4}
            />
            {BOOTH_SPECS.map((b) => {
              const bx = toSvgX(b.position.x - b.size.width / 2);
              const by = toSvgY(b.position.z - b.size.depth / 2);
              const bw =
                toSvgX(b.position.x + b.size.width / 2) - bx;
              const bh =
                toSvgY(b.position.z + b.size.depth / 2) - by;
              const isSelected = b.id === selectedBoothId;
              return (
                <rect
                  key={b.id}
                  x={bx}
                  y={by}
                  width={bw}
                  height={bh}
                  rx={4}
                  fill={b.accentHex}
                  fillOpacity={isSelected ? 1 : 0.72}
                  stroke={isSelected ? '#0F172A' : 'none'}
                  strokeWidth={4}
                />
              );
            })}
            {activePath.length > 1 && (
              <polyline
                points={pathPointsAttr}
                fill="none"
                stroke="#0284C7"
                strokeWidth={7}
                strokeDasharray="10 8"
                strokeLinecap="round"
              />
            )}
            {crowd.map((agent) => (
              <circle
                key={agent.id}
                cx={toSvgX(agent.x)}
                cy={toSvgY(agent.z)}
                r={3.5}
                fill="#64748B"
                fillOpacity={0.55}
              />
            ))}
            <g transform={`translate(${attX}, ${attY}) rotate(${headingDeg})`}>
              <polygon points="0,-16 11,10 0,4 -11,10" fill="#0284C7" />
              <circle r={6} fill="#FFFFFF" stroke="#0284C7" strokeWidth={4} />
            </g>
          </svg>
        </button>
      </div>
    );
  }

  // Expanded Interactive Floor Plan Sheet
  return (
    <div
      role="dialog"
      aria-label="Live Exhibition Navigation Map"
      className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-slate-900/45 p-0 sm:items-center sm:p-6"
    >
      <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Live Exhibition Floor Plan
            </h2>
            <p className="text-xs text-slate-500">
              Tap any booth to route or tap an open aisle to walk there
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleExpand(false)}
            aria-label="Close live navigation map"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Zone Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setZoneFilter('All')}
            className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              zoneFilter === 'All'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Zones
          </button>
          {EXPO_ZONES.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoneFilter(z)}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                zoneFilter === z
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {z}
            </button>
          ))}
        </div>

        {/* Interactive SVG Hall Map */}
        <div className="relative flex-1 overflow-y-auto bg-slate-50 p-3 sm:p-5">
          <div className="mx-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              onClick={handleMapFloorClick}
              className="w-full cursor-crosshair rounded-xl bg-[#EEF1F5]"
            >
              {/* Subtle aisle grid */}
              <rect
                x={20}
                y={20}
                width={SVG_W - 40}
                height={SVG_H - 40}
                fill="none"
                stroke="#CBD5E1"
                strokeWidth={2}
                rx={8}
              />
              <rect
                x={toSvgX(-3.2)}
                y={toSvgY(-9.5)}
                width={toSvgX(3.2) - toSvgX(-3.2)}
                height={toSvgY(19.5) - toSvgY(-9.5)}
                fill="#E2E8F0"
                rx={6}
              />
              <text
                x={toSvgX(0)}
                y={toSvgY(19.5)}
                textAnchor="middle"
                fill="#64748B"
                fontSize={12}
                fontWeight={600}
              >
                SOUTH ENTRANCE
              </text>

              {/* Booth footprints */}
              {BOOTH_SPECS.map((booth) => {
                const isMatch = filteredBooths.some((f) => f.id === booth.id);
                const bx = toSvgX(booth.position.x - booth.size.width / 2);
                const by = toSvgY(booth.position.z - booth.size.depth / 2);
                const bw =
                  toSvgX(booth.position.x + booth.size.width / 2) - bx;
                const bh =
                  toSvgY(booth.position.z + booth.size.depth / 2) - by;
                const isSelected = booth.id === selectedBoothId;
                const isVisited = visitedIds.includes(booth.id);

                return (
                  <g
                    key={booth.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectBooth(booth.id);
                    }}
                    className="cursor-pointer"
                    opacity={isMatch ? 1 : 0.28}
                  >
                    <rect
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      rx={8}
                      fill={isSelected ? booth.accentHex : '#FFFFFF'}
                      stroke={booth.accentHex}
                      strokeWidth={isSelected ? 4 : 2.5}
                    />
                    <text
                      x={bx + bw / 2}
                      y={by + bh / 2 - 4}
                      textAnchor="middle"
                      fontSize={14}
                      fontWeight={700}
                      fill={isSelected ? '#FFFFFF' : '#0F172A'}
                    >
                      {booth.code}
                    </text>
                    <text
                      x={bx + bw / 2}
                      y={by + bh / 2 + 12}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={500}
                      fill={isSelected ? '#F8FAFC' : '#475569'}
                    >
                      {booth.name.split(' ')[0]}
                    </text>
                    {isVisited && (
                      <circle
                        cx={bx + bw - 8}
                        cy={by + 8}
                        r={7}
                        fill="#10B981"
                      />
                    )}
                  </g>
                );
              })}

              {/* Active Navigation Route */}
              {activePath.length > 1 && (
                <polyline
                  points={pathPointsAttr}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth={4}
                  strokeDasharray="8 6"
                  strokeLinecap="round"
                />
              )}

              {/* Live Virtual Crowd */}
              {crowd.map((agent) => (
                <circle
                  key={agent.id}
                  cx={toSvgX(agent.x)}
                  cy={toSvgY(agent.z)}
                  r={3.2}
                  fill="#64748B"
                  fillOpacity={0.55}
                />
              ))}

              {/* Attendee Marker & Heading Cone */}
              <g transform={`translate(${attX}, ${attY}) rotate(${headingDeg})`}>
                <path
                  d="M 0 0 L -18 -40 A 42 42 0 0 1 18 -40 Z"
                  fill="#0284C7"
                  fillOpacity={0.18}
                />
                <polygon points="0,-13 9,9 0,4 -9,9" fill="#0284C7" />
                <circle
                  r={5.5}
                  fill="#FFFFFF"
                  stroke="#0284C7"
                  strokeWidth={3}
                />
              </g>
            </svg>
          </div>

          {/* Map Legend */}
          <div className="mx-auto mt-3 flex max-w-xl flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-600" />
                You
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-slate-400" />
                Attendees ({crowd.length})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Visited
              </span>
            </div>
            {activePath.length > 1 && (
              <span className="font-mono font-semibold text-sky-700 tabular-nums">
                Route: {distanceLabel} · {etaLabel}
              </span>
            )}
          </div>
        </div>

        {/* Selected Booth Quick Action Bar */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          {activeBooth ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900">
                    {activeBooth.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeBooth.zone}</span>
                  {visitedIds.includes(activeBooth.id) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <Check className="h-3.5 w-3.5" /> Visited
                      </span>
                    </>
                  )}
                </div>
                <p className="truncate font-display text-base font-semibold text-slate-900">
                  {activeBooth.name}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onWalkToBooth(activeBooth.id);
                    onToggleExpand(false);
                  }}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 sm:flex-none"
                >
                  <Navigation className="h-4 w-4" />
                  Walk Here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTeleportToBooth(activeBooth.id);
                    onToggleExpand(false);
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <Zap className="h-4 w-4 text-slate-600" />
                  Teleport
                </button>
              </div>
            </div>
          ) : (
            <p className="text-center text-xs text-slate-500">
              Select a booth on the floor plan above to start turn-by-turn
              navigation.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
