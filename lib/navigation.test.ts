import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTENDEE_SPAWN, BOOTH_SPECS, HALL_BOUNDS } from './expo-data';
import {
  computePathLength,
  computeViewRelativeMove,
  describeHallZone,
  findNearestBooth,
  findPath,
  formatCompassHeading,
  formatDistanceAndEta,
  isPointInsideBooth,
  isWalkable,
  resolveCollision,
  simulateCrowdPositions,
} from './navigation';

test('attendee spawn and every booth entrance are walkable', () => {
  assert.equal(isWalkable(ATTENDEE_SPAWN, BOOTH_SPECS), true);
  for (const booth of BOOTH_SPECS) {
    assert.equal(
      isWalkable(booth.entrance, BOOTH_SPECS, 0.35),
      true,
      `Entrance for ${booth.code} should be walkable`
    );
  }
});

test('computeViewRelativeMove aligns walk pad controls to camera yaw', () => {
  // Facing North (-Z, yaw = 0): forward (z = -1) moves -Z, right (x = +1) moves +X
  const fwdNorth = computeViewRelativeMove({ x: 0, z: -1 }, 0);
  assert.ok(Math.abs(fwdNorth.x) < 1e-6);
  assert.ok(Math.abs(fwdNorth.z - -1) < 1e-6);

  const leftNorth = computeViewRelativeMove({ x: -1, z: 0 }, 0);
  assert.ok(Math.abs(leftNorth.x - -1) < 1e-6);
  assert.ok(Math.abs(leftNorth.z) < 1e-6);

  // Turned 90 deg CCW (facing West -X, yaw = +PI/2):
  // Forward moves -X, Left moves +Z (South), Right moves -Z (North)
  const fwdWest = computeViewRelativeMove({ x: 0, z: -1 }, Math.PI / 2);
  assert.ok(Math.abs(fwdWest.x - -1) < 1e-6);
  assert.ok(Math.abs(fwdWest.z) < 1e-6);

  const leftWest = computeViewRelativeMove({ x: -1, z: 0 }, Math.PI / 2);
  assert.ok(Math.abs(leftWest.x) < 1e-6);
  assert.ok(Math.abs(leftWest.z - 1) < 1e-6);

  // Turned 180 deg (facing South +Z, yaw = PI):
  // Forward moves +Z, Left moves +X (East)
  const fwdSouth = computeViewRelativeMove({ x: 0, z: -1 }, Math.PI);
  assert.ok(Math.abs(fwdSouth.x) < 1e-6);
  assert.ok(Math.abs(fwdSouth.z - 1) < 1e-6);

  const leftSouth = computeViewRelativeMove({ x: -1, z: 0 }, Math.PI);
  assert.ok(Math.abs(leftSouth.x - 1) < 1e-6);
  assert.ok(Math.abs(leftSouth.z) < 1e-6);
});

test('formatCompassHeading and describeHallZone return accurate telemetry', () => {
  assert.deepEqual(formatCompassHeading(0), { cardinal: 'N', degrees: 0 });
  assert.deepEqual(formatCompassHeading(Math.PI / 2), { cardinal: 'W', degrees: 270 });
  assert.deepEqual(formatCompassHeading(-Math.PI / 2), { cardinal: 'E', degrees: 90 });
  assert.equal(describeHallZone(ATTENDEE_SPAWN), 'South Entrance Promenade');
  assert.equal(describeHallZone({ x: 0, z: -9 }), 'Keynote Plaza');
});

test('findPath routes cleanly from spawn to every booth without crossing booth footprints', () => {
  for (const booth of BOOTH_SPECS) {
    const path = findPath(ATTENDEE_SPAWN, booth.entrance, BOOTH_SPECS);
    assert.ok(path.length >= 2, `Path to ${booth.code} must have at least 2 waypoints`);

    const last = path[path.length - 1];
    assert.ok(
      Math.hypot(last.x - booth.entrance.x, last.z - booth.entrance.z) < 0.8,
      `Path to ${booth.code} should end near its entrance`
    );

    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        for (const obstacle of BOOTH_SPECS) {
          assert.equal(
            isPointInsideBooth(p, obstacle, 0.05),
            false,
            `Path to ${booth.code} cut through ${obstacle.code} at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`
          );
        }
      }
    }
  }
});

test('resolveCollision prevents entering booth footprints and clamps to hall bounds', () => {
  const targetBooth = BOOTH_SPECS[1]; // A1
  const pushed = resolveCollision(targetBooth.position, 0.7, BOOTH_SPECS);
  assert.equal(isPointInsideBooth(pushed, targetBooth, 0.1), false);

  const clamped = resolveCollision({ x: 999, z: -999 }, 0.7, BOOTH_SPECS);
  assert.ok(clamped.x <= HALL_BOUNDS.maxX - 0.7);
  assert.ok(clamped.z >= HALL_BOUNDS.minZ + 0.7);
});

test('distance, ETA formatting, and nearest booth detection work accurately', () => {
  const path = findPath(ATTENDEE_SPAWN, BOOTH_SPECS[0].entrance, BOOTH_SPECS);
  const length = computePathLength(path);
  assert.ok(length > 15);

  const formatted = formatDistanceAndEta(22, 5.5);
  assert.equal(formatted.distanceLabel, '22 m');
  assert.equal(formatted.etaLabel, '~4s walk');

  const arrived = formatDistanceAndEta(0.2, 5.5);
  assert.equal(arrived.distanceLabel, '0 m');
  assert.equal(arrived.etaLabel, 'Arrived');

  const nearest = findNearestBooth(BOOTH_SPECS[0].entrance, BOOTH_SPECS, 3.0);
  assert.equal(nearest?.id, BOOTH_SPECS[0].id);
});

test('simulateCrowdPositions generates deterministic non-overlapping positions within hall bounds', () => {
  const t1 = simulateCrowdPositions(12.5, BOOTH_SPECS, 20);
  const t2 = simulateCrowdPositions(12.5, BOOTH_SPECS, 20);
  assert.equal(t1.length, 20);
  assert.deepEqual(t1, t2);

  for (const agent of t1) {
    assert.ok(agent.x >= HALL_BOUNDS.minX && agent.x <= HALL_BOUNDS.maxX);
    assert.ok(agent.z >= HALL_BOUNDS.minZ && agent.z <= HALL_BOUNDS.maxZ);
    for (const booth of BOOTH_SPECS) {
      assert.equal(isPointInsideBooth(agent, booth, 0.0), false);
    }
  }
});
