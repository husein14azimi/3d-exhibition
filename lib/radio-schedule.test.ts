import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BOOTH_SPECS } from './expo-data';
import { RADIO_SPOTS, selectNextRadioSpot } from './radio-schedule';

test('selectNextRadioSpot favors higher-weight sponsors and avoids back-to-back repeats', () => {
  // Deterministic frequency check over 1000 evenly spaced samples
  const counts = new Map<string, number>();
  let lastId: string | null = null;
  for (let i = 0; i < 1000; i++) {
    const r = (i + 0.5) / 1000;
    const picked = selectNextRadioSpot(RADIO_SPOTS, lastId, () => r);
    assert.ok(picked);
    assert.notEqual(picked.id, lastId, 'Should not repeat the exact same booth back-to-back');
    counts.set(picked.id, (counts.get(picked.id) ?? 0) + 1);
    lastId = picked.id;
  }

  // Platinum spot (weight 5) should air significantly more often than standard spot (weight 1)
  const platinumCount = counts.get('spot-k1') ?? 0;
  const standardCount = counts.get('spot-a2') ?? 0;
  assert.ok(
    platinumCount > standardCount * 2,
    `Expected platinum (${platinumCount}) > 2x standard (${standardCount})`
  );
});

test('every configured booth banner, video, and radio MP3 exists in public/', () => {
  for (const spot of RADIO_SPOTS) {
    const filePath = join(process.cwd(), 'public', spot.audioSrc);
    assert.equal(existsSync(filePath), true, `Missing radio audio file: ${filePath}`);
  }
  for (const booth of BOOTH_SPECS) {
    for (const banner of booth.banners) {
      const filePath = join(process.cwd(), 'public', banner.src);
      assert.equal(existsSync(filePath), true, `Missing booth banner asset: ${filePath}`);
      if (banner.fallbackSrc) {
        const fbPath = join(process.cwd(), 'public', banner.fallbackSrc);
        assert.equal(existsSync(fbPath), true, `Missing banner fallback asset: ${fbPath}`);
      }
    }
    if (booth.subBooths) {
      for (const sub of booth.subBooths) {
        const subPath = join(process.cwd(), 'public', sub.bannerSrc);
        assert.equal(existsSync(subPath), true, `Missing sub-booth banner: ${subPath}`);
      }
    }
  }
});
