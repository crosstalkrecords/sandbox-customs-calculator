const test = require('node:test');
const assert = require('node:assert/strict');
const all = require('../shop-all-browser-v0.1.7-rc8.js');
const vinyl = require('../vinyl-browser-v0.3.6-rc21.js');

const DAY = 24 * 60 * 60 * 1000;

test('a 40-day-old published index remains available during live reconciliation', () => {
  const now = Math.max(all.PUBLIC_SEED.at, vinyl.PUBLIC_VINYL_SEED.at) + 40 * DAY;
  const browse = all.validPublicSeed(all.PUBLIC_SEED, now);
  assert.equal(browse?.seed, true);
  assert.equal(browse.rows.length, 1441);
  assert.equal(vinyl.validPublicVinylSeed(vinyl.PUBLIC_VINYL_SEED, now), true);
  assert.equal(vinyl.PUBLIC_VINYL_SEED.rows.used.length, 862);
});

test('future and malformed public snapshots cannot masquerade as a usable browse index', () => {
  const now = Math.max(all.PUBLIC_SEED.at, vinyl.PUBLIC_VINYL_SEED.at);
  assert.equal(all.validPublicSeed({ ...all.PUBLIC_SEED, at: now + 61000 }, now), null);
  assert.equal(all.validPublicSeed({ at: all.PUBLIC_SEED.at, rows: [] }, now), null);
  assert.equal(vinyl.validPublicVinylSeed({ ...vinyl.PUBLIC_VINYL_SEED, at: now + 61000 }, now), false);
  assert.equal(vinyl.validPublicVinylSeed({ at: vinyl.PUBLIC_VINYL_SEED.at, rows: { used: [], sealed: [] } }, now), false);
});
