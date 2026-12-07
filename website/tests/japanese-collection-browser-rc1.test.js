const assert = require('node:assert/strict');
const browser = require('../japanese-collection-browser-v0.1.0-rc1.js');

const record = (id, artist, title, price, overrides = {}) => ({
  id: String(id), type: 'ReleaseItem', isForbiddenForSale: false,
  uri: `https://www.crosstalkrecords.com/release/${id}/record`,
  data: {
    title, country: 'Japan', genres: ['Jazz'], releaseDate: Date.UTC(1978, 0, 1),
    artists: [{ name: artist }], images: [{ uri: 'https://images.example/cover.jpg' }],
    formats: [{ name: 'Vinyl', descriptions: ['LP'] }]
  },
  listings: [{ id: id * 10, secondHand: true, preOrder: false,
    prices: { sale: price }, stock: { quantity: 1 } }],
  ...overrides
});

async function run() {
  const records = Array.from({ length: 101 }, (_, i) => record(i + 1,
    `Artist ${String(101 - i).padStart(3, '0')}`, `Title ${i + 1}`, 101 - i));
  records[99] = record(100, 'Unavailable', 'Stock zero', 1,
    { listings: [{ secondHand: true, prices: { sale: 1 }, stock: { quantity: 0 } }] });
  records[100] = record(101, 'Various', 'Not vinyl', 1,
    { data: { title: 'Not vinyl', formats: [{ name: 'CD', descriptions: [] }] } });
  let calls = 0;
  const rows = await browser.fetchAll(async ({ variables }) => {
    calls++;
    const page = variables.pagination.page;
    assert.equal(variables.pagination.limit, 100);
    assert.equal(variables.pagination.sort, 'posted');
    return { data: { collectionItems: { collection: { id: 22 },
      items: records.slice((page - 1) * 100, page * 100),
      pagination: { page, hasMore: page === 1 } } } };
  });
  assert.equal(calls, 2);
  assert.equal(rows.length, 99);
  assert.equal(rows[0].artist, 'Artist 101');
  assert.equal(browser.sorted(rows, 'artist-az')[0].artist, 'Artist 003');
  assert.equal(browser.sorted(rows, 'price-low')[0].price, 3);
  assert.equal(browser.sorted(rows, 'price-low')[24].price, 27);
  assert.equal(browser.matching(rows, { genre: 'Jazz', country: 'Japan', year: '1978' }).length, 99);
  assert.equal(browser.matching(rows, { genre: 'Rock' }).length, 0);
  assert.deepEqual(browser.facetOptions(rows).format, ['LP']);

  const multi = browser.normalize(record(200, 'Artist', 'Multiple offers', 80,
    { listings: [
      { prices: { sale: 80 }, stock: { quantity: 1 }, secondHand: true },
      { prices: { sale: 40 }, stock: { quantity: 1 }, secondHand: true }
    ] }), 0);
  assert.equal(multi.price, 40);
  assert.equal(multi.offerCount, 2);
  assert.equal(browser.normalize(record(201, 'Forbidden', 'Record', 10,
    { isForbiddenForSale: true }), 0), null);

  await assert.rejects(browser.fetchAll(async ({ variables }) => ({ data: {
    collectionItems: { collection: { id: 22 },
      items: [records[0]], pagination: { page: variables.pagination.page, hasMore: true } }
  } })), /changed during scan/);
  await assert.rejects(browser.fetchAll(async ({ variables }) => ({ data: {
    collectionItems: { collection: { id: 22 },
      items: [], pagination: { page: variables.pagination.page, hasMore: true } }
  } })), /Incomplete collection page/);
  console.log('Japanese collection browser: all checks passed');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
