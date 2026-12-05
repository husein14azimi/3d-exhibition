/**
 * ============================================================================
 * EXHIBITION RADIO SCHEDULER & SPONSORSHIP WEIGHT ALGORITHM
 * ============================================================================
 * Edit `RADIO_SCHEDULE_CONFIG` or `RADIO_SPOTS` below to customize:
 *   1. `intervalMs`: How often the radio triggers an announcement.
 *   2. `weight`: How often a booth is selected (higher spend = higher weight).
 *   3. `audioSrc`: Path to the `.mp3` announcement file inside `/public/radio/`.
 * ============================================================================
 */

export interface RadioSpot {
  id: string;
  boothId: string;
  boothCode: string;
  boothName: string;
  /** Path relative to `/public` (served at `/radio/...`) */
  audioSrc: string;
  /** Sponsorship spend weight: e.g. Platinum = 5, Gold = 3, Standard = 1 */
  weight: number;
  /** Short ticker headline shown on screen while announcement airs */
  announcementText: string;
  /** Fallback visual duration (ms) if browser autoplay is blocked or audio has no metadata */
  fallbackDurationMs: number;
}

export const RADIO_SCHEDULE_CONFIG = {
  /** Radio starts ON by default */
  defaultEnabled: true,
  /** Delay before the very first announcement after page load (ms) */
  initialDelayMs: 4500,
  /** Fixed period between announcements (ms) */
  intervalMs: 20000,
} as const;

export const RADIO_SPOTS: RadioSpot[] = [
  {
    id: 'spot-k1',
    boothId: 'k1-keynote',
    boothCode: 'K1',
    boothName: 'Main Keynote Stage',
    audioSrc: '/radio/k1-keynote.mp3',
    weight: 5,
    announcementText: 'Now live at Main Keynote Stage (K1): Spatial Worlds for Mobile.',
    fallbackDurationMs: 4000,
  },
  {
    id: 'spot-a1',
    boothId: 'a1-apex',
    boothCode: 'A1',
    boothName: 'Apex Robotics Pavilion',
    audioSrc: '/radio/a1-apex.mp3',
    weight: 4,
    announcementText: 'Visit Pavilion A1 — Apex Robotics & 3 live partner workcells.',
    fallbackDurationMs: 4000,
  },
  {
    id: 'spot-c1',
    boothId: 'c1-veloce',
    boothCode: 'C1',
    boothName: 'Veloce Mobility',
    audioSrc: '/radio/c1-veloce.mp3',
    weight: 3,
    announcementText: 'Turntable demo starting at Booth C1 — Veloce Autonomous EV Pod.',
    fallbackDurationMs: 4000,
  },
  {
    id: 'spot-b1',
    boothId: 'b1-kinetix',
    boothCode: 'B1',
    boothName: 'Kinetix Spatial',
    audioSrc: '/radio/b1-kinetix.mp3',
    weight: 3,
    announcementText: 'Explore volumetric prism optics at Booth B1 — Kinetix Spatial.',
    fallbackDurationMs: 4000,
  },
  {
    id: 'spot-c2',
    boothId: 'c2-nimbus',
    boothCode: 'C2',
    boothName: 'Nimbus Cloud Hub',
    audioSrc: '/radio/c2-nimbus.mp3',
    weight: 2,
    announcementText: 'Edge compute pods & cooling demos open at Pavilion C2.',
    fallbackDurationMs: 4000,
  },
  {
    id: 'spot-b2',
    boothId: 'b2-aether',
    boothCode: 'B2',
    boothName: 'Aether BioLabs',
    audioSrc: '/radio/b2-aether.mp3',
    weight: 2,
    announcementText: 'Microfluidic assay telemetry running live at Booth B2 — Aether BioLabs.',
    fallbackDurationMs: 4000,
  },
  {
    id: 'spot-a2',
    boothId: 'a2-solis',
    boothCode: 'A2',
    boothName: 'Solis Energy',
    audioSrc: '/radio/a2-solis.mp3',
    weight: 1,
    announcementText: 'See helical urban wind turbines at Booth A2 — Solis Energy.',
    fallbackDurationMs: 4000,
  },
];

/**
 * Easy-to-edit weighted announcement selection algorithm.
 * - Filters out invalid/zero-weight spots.
 * - Avoids picking the immediately preceding booth when alternatives exist.
 * - Samples proportionally to each booth's `weight` (higher spend = played more often).
 */
export function selectNextRadioSpot(
  spots: RadioSpot[],
  lastPlayedSpotId: string | null,
  randomFn: () => number = Math.random
): RadioSpot | null {
  const valid = spots.filter((s) => s.weight > 0);
  if (valid.length === 0) return null;
  if (valid.length === 1) return valid[0];

  const pool =
    lastPlayedSpotId && valid.some((s) => s.id !== lastPlayedSpotId)
      ? valid.filter((s) => s.id !== lastPlayedSpotId)
      : valid;

  const totalWeight = pool.reduce((sum, s) => sum + s.weight, 0);
  if (totalWeight <= 0) return pool[0];

  let target = Math.max(0, Math.min(0.999999, randomFn())) * totalWeight;
  for (const spot of pool) {
    target -= spot.weight;
    if (target <= 0) {
      return spot;
    }
  }
  return pool[pool.length - 1];
}
