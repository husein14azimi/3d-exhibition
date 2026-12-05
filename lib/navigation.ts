import { BoothSpec, HALL_BOUNDS } from './expo-data';

export interface Vec2 {
  x: number;
  z: number;
}

const GRID_CELL = 2; // 2m grid resolution for fast mobile A* pathfinding
const COLLISION_PADDING = 0.65; // Buffer around booth AABBs so avatar & path stay clear

function getGridDims() {
  const cols = Math.floor((HALL_BOUNDS.maxX - HALL_BOUNDS.minX) / GRID_CELL) + 1;
  const rows = Math.floor((HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ) / GRID_CELL) + 1;
  return { cols, rows };
}

export function clampToHall(pos: Vec2, margin = 1.0): Vec2 {
  return {
    x: Math.max(HALL_BOUNDS.minX + margin, Math.min(HALL_BOUNDS.maxX - margin, pos.x)),
    z: Math.max(HALL_BOUNDS.minZ + margin, Math.min(HALL_BOUNDS.maxZ - margin, pos.z)),
  };
}

/**
 * Converts screen-relative walk pad / keyboard input into world XZ displacement
 * aligned with the camera's horizontal facing yaw.
 *
 * Convention:
 * - yaw = 0 faces -Z (North); forward = (-sin(yaw), -cos(yaw))
 * - input.z < 0 means "Walk Forward" (Up on D-pad / W)
 * - input.z > 0 means "Walk Backward" (Down on D-pad / S)
 * - input.x > 0 means "Strafe Right" (Right on D-pad / D)
 * - input.x < 0 means "Strafe Left" (Left on D-pad / A)
 */
export function computeViewRelativeMove(input: Vec2, cameraYaw: number): Vec2 {
  const mag = Math.hypot(input.x, input.z);
  if (mag < 1e-4) {
    return { x: 0, z: 0 };
  }

  const normX = input.x / Math.max(1, mag);
  const normZ = input.z / Math.max(1, mag);

  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  // Moving forward corresponds to -normZ
  const forwardAmt = -normZ;
  const rightAmt = normX;

  return {
    x: forwardX * forwardAmt + rightX * rightAmt,
    z: forwardZ * forwardAmt + rightZ * rightAmt,
  };
}

export function formatCompassHeading(yaw: number): {
  cardinal: string;
  degrees: number;
} {
  // yaw = 0 -> North (0 deg); positive yaw rotates CCW (West = 270 deg, East = 90 deg)
  const rawDeg = ((-yaw * 180) / Math.PI) % 360;
  const degrees = Math.round((rawDeg + 360) % 360) % 360;
  const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(degrees / 45) % 8;
  return { cardinal: cardinals[idx], degrees };
}

export function describeHallZone(pos: Vec2): string {
  if (pos.z <= -6.5) {
    if (pos.x < -7) return 'North-West Spatial Wing';
    if (pos.x > 7) return 'North-East Cloud Wing';
    return 'Keynote Plaza';
  }
  if (pos.z >= 13) return 'South Entrance Promenade';
  if (pos.x < -9) return 'West Exhibition Aisle';
  if (pos.x > 9) return 'East Exhibition Aisle';
  return 'Central Promenade';
}

export function isPointInsideBooth(
  pos: Vec2,
  booth: BoothSpec,
  padding = COLLISION_PADDING
): boolean {
  const halfW = booth.size.width / 2 + padding;
  const halfD = booth.size.depth / 2 + padding;
  return (
    pos.x >= booth.position.x - halfW &&
    pos.x <= booth.position.x + halfW &&
    pos.z >= booth.position.z - halfD &&
    pos.z <= booth.position.z + halfD
  );
}

export function isWalkable(pos: Vec2, booths: BoothSpec[], padding = COLLISION_PADDING): boolean {
  if (
    pos.x < HALL_BOUNDS.minX + 0.8 ||
    pos.x > HALL_BOUNDS.maxX - 0.8 ||
    pos.z < HALL_BOUNDS.minZ + 0.8 ||
    pos.z > HALL_BOUNDS.maxZ - 0.8
  ) {
    return false;
  }
  for (const booth of booths) {
    if (isPointInsideBooth(pos, booth, padding)) {
      return false;
    }
  }
  return true;
}

/**
 * Resolves circle-vs-AABB sliding collision against all booths and hall perimeter walls.
 */
export function resolveCollision(
  pos: Vec2,
  radius: number,
  booths: BoothSpec[]
): Vec2 {
  const result = clampToHall(pos, radius + 0.3);

  for (const booth of booths) {
    const halfW = booth.size.width / 2;
    const halfD = booth.size.depth / 2;
    const minX = booth.position.x - halfW;
    const maxX = booth.position.x + halfW;
    const minZ = booth.position.z - halfD;
    const maxZ = booth.position.z + halfD;

    const closestX = Math.max(minX, Math.min(result.x, maxX));
    const closestZ = Math.max(minZ, Math.min(result.z, maxZ));
    const dx = result.x - closestX;
    const dz = result.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        result.x += (dx / dist) * push;
        result.z += (dz / dist) * push;
      } else {
        const leftPen = result.x - minX;
        const rightPen = maxX - result.x;
        const topPen = result.z - minZ;
        const bottomPen = maxZ - result.z;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) result.x = minX - radius;
        else if (minPen === rightPen) result.x = maxX + radius;
        else if (minPen === topPen) result.z = minZ - radius;
        else result.z = maxZ + radius;
      }
    }
  }

  return clampToHall(result, radius + 0.3);
}

function worldToCell(pos: Vec2): { c: number; r: number } {
  const { cols, rows } = getGridDims();
  const c = Math.max(
    0,
    Math.min(cols - 1, Math.round((pos.x - HALL_BOUNDS.minX) / GRID_CELL))
  );
  const r = Math.max(
    0,
    Math.min(rows - 1, Math.round((pos.z - HALL_BOUNDS.minZ) / GRID_CELL))
  );
  return { c, r };
}

function cellToWorld(c: number, r: number): Vec2 {
  return {
    x: HALL_BOUNDS.minX + c * GRID_CELL,
    z: HALL_BOUNDS.minZ + r * GRID_CELL,
  };
}

function findNearestWalkableCell(
  startCell: { c: number; r: number },
  blocked: boolean[],
  cols: number,
  rows: number
): { c: number; r: number } {
  const idx = startCell.r * cols + startCell.c;
  if (!blocked[idx]) return startCell;

  for (let radius = 1; radius <= 6; radius++) {
    let best: { c: number; r: number } | null = null;
    let bestDist = Infinity;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const nc = startCell.c + dc;
        const nr = startCell.r + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        if (!blocked[nr * cols + nc]) {
          const d = dc * dc + dr * dr;
          if (d < bestDist) {
            bestDist = d;
            best = { c: nc, r: nr };
          }
        }
      }
    }
    if (best) return best;
  }
  return startCell;
}

function lineOfSightClear(a: Vec2, b: Vec2, booths: BoothSpec[]): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(2, Math.ceil(dist / 0.5));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const p = { x: a.x + dx * t, z: a.z + dz * t };
    if (!isWalkable(p, booths, COLLISION_PADDING * 0.9)) {
      return false;
    }
  }
  return true;
}

/**
 * Finds an obstacle-free, smoothed path in the exhibition hall using A* + string-pulling.
 */
export function findPath(start: Vec2, goal: Vec2, booths: BoothSpec[]): Vec2[] {
  const clampedStart = resolveCollision(start, 0.7, booths);
  const clampedGoal = resolveCollision(goal, 0.7, booths);

  if (lineOfSightClear(clampedStart, clampedGoal, booths)) {
    return [clampedStart, clampedGoal];
  }

  const { cols, rows } = getGridDims();
  const total = cols * rows;
  const blocked = new Array<boolean>(total).fill(false);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const world = cellToWorld(c, r);
      if (!isWalkable(world, booths, COLLISION_PADDING)) {
        blocked[r * cols + c] = true;
      }
    }
  }

  const startCell = findNearestWalkableCell(worldToCell(clampedStart), blocked, cols, rows);
  const goalCell = findNearestWalkableCell(worldToCell(clampedGoal), blocked, cols, rows);

  const startIdx = startCell.r * cols + startCell.c;
  const goalIdx = goalCell.r * cols + goalCell.c;

  if (startIdx === goalIdx) {
    return [clampedStart, clampedGoal];
  }

  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const openSet: number[] = [startIdx];

  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(goalCell.c - startCell.c, goalCell.r - startCell.r);

  const dirs = [
    { dc: 1, dr: 0, cost: 1 },
    { dc: -1, dr: 0, cost: 1 },
    { dc: 0, dr: 1, cost: 1 },
    { dc: 0, dr: -1, cost: 1 },
    { dc: 1, dr: 1, cost: Math.SQRT2 },
    { dc: -1, dr: 1, cost: Math.SQRT2 },
    { dc: 1, dr: -1, cost: Math.SQRT2 },
    { dc: -1, dr: -1, cost: Math.SQRT2 },
  ];

  let found = false;
  while (openSet.length > 0) {
    let bestPos = 0;
    for (let i = 1; i < openSet.length; i++) {
      if (fScore[openSet[i]] < fScore[openSet[bestPos]]) {
        bestPos = i;
      }
    }
    const current = openSet.splice(bestPos, 1)[0];
    if (current === goalIdx) {
      found = true;
      break;
    }
    closed[current] = 1;

    const cc = current % cols;
    const cr = Math.floor(current / cols);

    for (const d of dirs) {
      const nc = cc + d.dc;
      const nr = cr + d.dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      if (closed[nIdx] || blocked[nIdx]) continue;

      if (d.dc !== 0 && d.dr !== 0) {
        if (blocked[cr * cols + nc] || blocked[nr * cols + cc]) continue;
      }

      const tentativeG = gScore[current] + d.cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(goalCell.c - nc, goalCell.r - nr);
        if (!openSet.includes(nIdx)) {
          openSet.push(nIdx);
        }
      }
    }
  }

  if (!found) {
    return [clampedStart, clampedGoal];
  }

  const rawPoints: Vec2[] = [];
  let curr = goalIdx;
  while (curr !== -1) {
    const c = curr % cols;
    const r = Math.floor(curr / cols);
    rawPoints.push(cellToWorld(c, r));
    curr = cameFrom[curr];
  }
  rawPoints.reverse();
  rawPoints[0] = clampedStart;
  rawPoints[rawPoints.length - 1] = clampedGoal;

  // String-pull smoothing
  const smoothed: Vec2[] = [rawPoints[0]];
  let anchor = 0;
  while (anchor < rawPoints.length - 1) {
    let furthest = anchor + 1;
    for (let probe = rawPoints.length - 1; probe > anchor + 1; probe--) {
      if (lineOfSightClear(rawPoints[anchor], rawPoints[probe], booths)) {
        furthest = probe;
        break;
      }
    }
    smoothed.push(rawPoints[furthest]);
    anchor = furthest;
  }

  return smoothed;
}

export function computePathLength(points: Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  return total;
}

export function formatDistanceAndEta(
  distanceMeters: number,
  walkSpeedMps = 5.5
): {
  distanceLabel: string;
  etaLabel: string;
} {
  const roundedDist = Math.max(0, Math.round(distanceMeters));
  if (roundedDist === 0) {
    return { distanceLabel: '0 m', etaLabel: 'Arrived' };
  }
  const seconds = Math.max(1, Math.round(distanceMeters / walkSpeedMps));
  return {
    distanceLabel: `${roundedDist} m`,
    etaLabel: `~${seconds}s walk`,
  };
}

export function findNearestBooth(
  pos: Vec2,
  booths: BoothSpec[],
  maxDistance = 3.5
): BoothSpec | null {
  let best: BoothSpec | null = null;
  let bestDist = maxDistance;
  for (const booth of booths) {
    const d = Math.hypot(pos.x - booth.entrance.x, pos.z - booth.entrance.z);
    if (d <= bestDist) {
      bestDist = d;
      best = booth;
    }
  }
  return best;
}

export function findNearestBoothWithDistance(
  pos: Vec2,
  booths: BoothSpec[]
): { booth: BoothSpec; distance: number } | null {
  let best: BoothSpec | null = null;
  let bestDist = Infinity;
  for (const booth of booths) {
    const d = Math.hypot(pos.x - booth.entrance.x, pos.z - booth.entrance.z);
    if (d < bestDist) {
      bestDist = d;
      best = booth;
    }
  }
  return best ? { booth: best, distance: bestDist } : null;
}

export interface CrowdAgentState {
  id: number;
  x: number;
  z: number;
  yaw: number;
  tintIndex: number;
}

/**
 * Deterministic smooth virtual crowd simulation along main conference aisles.
 */
export function simulateCrowdPositions(
  timeSec: number,
  booths: BoothSpec[],
  count = 24
): CrowdAgentState[] {
  const agents: CrowdAgentState[] = [];
  const loopWaypoints: Vec2[] = [
    { x: -10.5, z: 15 },
    { x: -10.5, z: -12 },
    { x: 0, z: -9 },
    { x: 10.5, z: -12 },
    { x: 10.5, z: 15 },
    { x: 0, z: 15.5 },
  ];
  const innerLoop: Vec2[] = [
    { x: -2.0, z: 14 },
    { x: -2.0, z: -8 },
    { x: 2.0, z: -8 },
    { x: 2.0, z: 14 },
  ];

  for (let i = 0; i < count; i++) {
    const speed = 0.032 + (i % 5) * 0.006;
    const phase = (i / count + timeSec * speed) % 1;

    if (i < 10) {
      const pts = i % 2 === 0 ? loopWaypoints : innerLoop;
      const segCount = pts.length;
      const scaled = phase * segCount;
      const idxA = Math.floor(scaled) % segCount;
      const idxB = (idxA + 1) % segCount;
      const frac = scaled - Math.floor(scaled);
      const a = pts[idxA];
      const b = pts[idxB];
      const rawPos = {
        x: a.x + (b.x - a.x) * frac,
        z: a.z + (b.z - a.z) * frac,
      };
      const safe = resolveCollision(rawPos, 0.55, booths);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      agents.push({ id: i, x: safe.x, z: safe.z, yaw, tintIndex: i % 5 });
    } else {
      const booth = booths[i % booths.length];
      const orbitAngle = timeSec * (0.35 + (i % 3) * 0.12) + i * 1.3;
      const offsetX = Math.cos(orbitAngle) * 0.9;
      const offsetZ = Math.sin(orbitAngle) * 1.1;
      const safe = resolveCollision(
        {
          x: booth.entrance.x + offsetX,
          z: booth.entrance.z + offsetZ,
        },
        0.5,
        booths
      );
      const yaw = Math.atan2(
        booth.position.x - safe.x,
        booth.position.z - safe.z
      );
      agents.push({ id: i, x: safe.x, z: safe.z, yaw, tintIndex: i % 5 });
    }
  }
  return agents;
}
