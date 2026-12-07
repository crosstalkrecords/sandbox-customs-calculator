const test = require('node:test');
const assert = require('node:assert/strict');
const browser = require('../vinyl-browser-v0.3.0-rc15.js');

function item(id, artist, title, sale, secondHand = false, quantity = 1) {
  return {
    id, uri: `https://www.crosstalkrecords.com/release/${id}/record`,
    type: 'ReleaseItem', isForbiddenForSale: false,
    data: { title, artists: [{ name: artist }], images: [],
      formats: [{ name: 'Vinyl', descriptions: ['LP'] }] },
    listings: [{ secondHand, prices: { sale }, stock: { quantity }, preOrder: false }]
  };
}
function response(items, hasMore) {
  return { data: { inventoryItems: { items, pagination: { hasMore } } } };
}

test('complete sort scans every eligible page before ordering, using native offer prices', async () => {
  const pages = [response([
    item(1, 'Zappa', 'The First', 70),
    item(2, 'A Tribe Called Quest', 'Low', 40),
    item(3, 'Sold out', 'Do not show', 1, false, 0)
  ], true), response([
    item(4, 'Björk', 'Another', 25),
    item(5, 'Used only', 'Not new', 10, true),
    item(6, 'Various', 'CD only', 30)
  ], false)];
  pages[1].data.inventoryItems.items[2].data.formats = [{ name: 'CD' }];
  const requests = [], progress = [];
  const rows = await browser.collectFullCategory({ category: 'sealed' }, {
    transport: async ({ variables }) => {
      requests.push(variables);
      return pages[variables.pagination.page - 1];
    }, onProgress: state => progress.push(state)
  });
  assert.deepEqual(requests.map(x => x.pagination.limit), [100, 100]);
  assert.deepEqual(requests.map(x => x.pagination.sort), ['created', 'created']);
  assert.deepEqual(requests.map(x => x.filters.condition), ['new', 'new']);
  assert.deepEqual(progress.map(x => x.eligibleCount), [2, 3]);
  assert.deepEqual(browser.sortFullRows(rows, 'artist-az').map(x => x.id), ['2', '4', '1']);
  assert.deepEqual(browser.sortFullRows(rows, 'artist-za').map(x => x.id), ['1', '4', '2']);
  assert.deepEqual(browser.sortFullRows(rows, 'title-az').map(x => x.id), ['4', '2', '1']);
  assert.deepEqual(browser.sortFullRows(rows, 'price-low').map(x => x.price), [25, 40, 70]);
  assert.deepEqual(browser.sortFullRows(rows, 'price-high').map(x => x.price), [70, 40, 25]);
  assert.deepEqual(rows.map(x => x.id), ['1', '2', '4']); // Cached source stays unmodified.
});

test('filtered Used scan never orders only the first server page', async () => {
  const facets = browser.parseFacetResponse({ data: { inventoryFiltersPagination: { filters: [
    { key: 'genres', type: 'string', options: [{ _id: 'Jazz', matches: 2 }] }
  ] } } });
  const pages = [response([item(11, 'Z', 'Last', 50, true)], true),
    response([item(12, 'A', 'First', 20, true)], false)];
  const rows = await browser.collectFullCategory({ category: 'used', facets: { genre: 'Jazz' } }, {
    config: { facetConfig: facets }, transport: async ({ variables }) => {
      assert.deepEqual(variables.filters.genres, ['Jazz']);
      assert.equal(variables.filters.condition, 'secondhand');
      return pages[variables.pagination.page - 1];
    }
  });
  assert.deepEqual(browser.sortFullRows(rows, 'artist-az').map(x => x.id), ['12', '11']);
  assert.equal(browser.buildVariables({ category: 'used', sort: 'artist-az' }).pagination.sort, 'created');
});

test('duplicate or interrupted pagination fails instead of presenting a partial A–Z', async () => {
  const repeated = response([item(1, 'Z', 'First', 10)], true);
  await assert.rejects(browser.collectFullCategory({ category: 'sealed' }, {
    transport: async () => repeated
  }), /Inventory changed during sort/);
  const active = new AbortController();
  await assert.rejects(browser.collectFullCategory({ category: 'sealed' }, {
    signal: active.signal, transport: async () => repeated,
    onProgress: () => active.abort()
  }), /Aborted/);
});
