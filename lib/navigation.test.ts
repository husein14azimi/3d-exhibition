import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTENDEE_SPAWN, BOOTH_SPECS, HALL_BOUNDS } from './expo-data';
import {
  computePathLength,
  findNearestBooth,
  findPath,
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

test('findPath routes cleanly from spawn to every booth without crossing booth footprints', () => {
  for (const booth of BOOTH_SPECS) {
    const path = findPath(ATTENDEE_SPAWN, booth.entrance, BOOTH_SPECS);
    assert.ok(path.length >= 2, `Path to ${booth.code} must have at least 2 waypoints`);

    const last = path[path.length - 1];
    assert.ok(
      Math.hypot(last.x - booth.entrance.x, last.z - booth.entrance.z) < 0.8,
      `Path to ${booth.code} should end near its entrance`
    );

    // Sample every segment to ensure no waypoint cuts through a booth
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
