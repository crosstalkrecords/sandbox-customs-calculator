const assert = require('node:assert/strict');
const browser = require('../vinyl-browser-v0.2.2-rc13.js');

function item(id, overrides = {}) {
  return {
    id, uri: `https://www.crosstalkrecords.com/release/${id}/example-record`,
    type: 'ReleaseItem', isForbiddenForSale: false,
    data: { title: 'Example Record', artists: [{ name: 'Artist' }],
      images: [{ uri: 'https://static.common-ground.io/covers/example.jpg' }],
      formats: [{ name: 'Vinyl', descriptions: ['LP'] }], genres: ['Rock'] },
    listings: [{ id: id * 10, secondHand: false, preOrder: false,
      available: 1760000000000, prices: { sale: 65 }, stock: { quantity: 1 } }],
    ...overrides,
  };
}
function response(items, hasMore) {
  return { data: { inventoryItems: { items, pagination: { hasMore } } } };
}
async function run() {
  assert.equal(browser.buildVariables({ category: 'sealed' }).filters.condition, 'new');
  assert.equal(browser.buildVariables({ category: 'used' }).filters.condition, 'secondhand');
  assert.equal(browser.CATEGORIES.sealed.fallback, '/catalogue?stock=instock&condition=new');
  assert.equal(browser.CATEGORIES.used.fallback, '/catalogue?stock=instock&condition=secondhand');
  assert.equal(browser.CATEGORIES.sealed.label, 'new vinyl');
  assert.equal(browser.CATEGORIES.used.label, 'used vinyl');
  assert.deepEqual(browser.buildVariables({ category: 'sealed' }).filters.formats, ['Vinyl']);
  assert.equal(browser.buildVariables({ category: 'sealed' }).pagination.limit, 24);
  assert.equal(browser.buildVariables({ category: 'sealed' }).pagination.sort, 'created');
  assert.equal(browser.buildVariables({ category: 'sealed' }).pagination.order, -1);
  assert.match(browser.QUERY, /id uri type/);
  assert.doesNotMatch(browser.QUERY, /\bstyles\b/);
  assert.throws(() => browser.buildVariables({ category: 'sealed', search: 'Beatles' }), /not verified/);
  assert.equal(browser.buildVariables({ category: 'sealed', sort: 'oldest' }).pagination.order, 1);
  const verifiedSort = { enabled: true, verified: true, options: [
    { id: 'recent', label: 'Recently added', field: 'created', order: -1, verified: true },
    { id: 'oldest', label: 'Oldest added', field: 'created', order: 1, verified: true }
  ] };
  assert.deepEqual(browser.buildVariables({ category: 'sealed', sort: 'recent' },
    { sortConfig: verifiedSort }).pagination,
    { page: 1, limit: 24, sort: 'created', order: -1 });
  assert.deepEqual(browser.buildVariables({ category: 'sealed', sort: 'oldest' },
    { sortConfig: verifiedSort }).pagination,
    { page: 1, limit: 24, sort: 'created', order: 1 });
  assert.throws(() => browser.buildVariables({ category: 'sealed', sort: 'artist' },
    { sortConfig: verifiedSort }), /Unknown sort mapping/);
  assert.throws(() => browser.buildVariables({ category: 'sealed', facets: { price: 'under50' } }), /Unverified facet/);
  const filterResponse = { data: { inventoryFiltersPagination: { pages: 1, filters: [
    { key: 'genres', type: 'string', options: [
      { _id: 'Rock', matches: 513 }, { _id: 'Jazz', matches: 12 },
      { _id: 'Folk, World, & Country', matches: 46 },
      { _id: 'World', matches: 11 }, { _id: '& Country', matches: 9 },
      { _id: 'Jazz; Rock; Funk / Soul; Folk', matches: 4 },
      { _id: 'Psychedelic Rock, Latin', matches: 2 },
      { _id: 'Unavailable', matches: 0 }, { _id: 'Rock', matches: 3 }] },
    { key: 'styles', type: 'string', options: [
      { _id: 'Punk', matches: 21 }, { _id: 'Post-Punk', matches: 8 }] },
    { key: 'Format descriptions', type: 'string', options: [
      { _id: 'LP', matches: 745 }, { _id: '7"', matches: 39 },
      { _id: 'Album', matches: 628 }, { _id: ' Reissue', matches: 17 },
      { _id: 'Reissue', matches: 398 }] },
    { key: 'years', type: 'string', options: [
      { _id: '2020', matches: 1 }, { _id: '20XX', matches: 1 },
      { _id: '2025', matches: 1 }] },
    { key: 'countries', type: 'string', options: [
      { _id: 'Japan', matches: 103 }, { _id: 'Australia', matches: 508 },
      { _id: '', matches: 12 }] }
  ] } } };
  const testedFacet = browser.parseFacetResponse(filterResponse);
  assert.deepEqual(testedFacet.genre.options.map(option => option.value),
    ['Rock', 'Jazz', 'Folk, World, & Country']);
  assert.deepEqual(browser.buildVariables({ category: 'sealed',
    facets: { genre: 'Folk, World, & Country' } }, { facetConfig: testedFacet }).filters.genres,
  ['Folk, World, & Country']);
  for (const badGenre of ['World', '& Country', 'Jazz; Rock; Funk / Soul; Folk',
    'Psychedelic Rock, Latin']) {
    assert.throws(() => browser.buildVariables({ category: 'sealed', facets: { genre: badGenre } },
      { facetConfig: testedFacet }), /Unknown facet value/);
  }
  assert.equal(browser.FACETS.style, undefined);
  assert.equal(testedFacet.style, undefined);
  assert.throws(() => browser.buildVariables({ category: 'sealed', facets: { style: 'Punk' } },
    { facetConfig: testedFacet }), /Unverified facet/);
  assert.deepEqual(testedFacet.format.options.map(option => option.value), ['LP', '7"', 'Reissue']);
  assert.deepEqual(testedFacet.year.options.map(option => option.value), ['2020', '2025']);
  assert.deepEqual(testedFacet.country.options.map(option => option.value), ['Japan', 'Australia']);
  assert.deepEqual(browser.buildVariables({ category: 'used', facets: { genre: 'Rock' } },
    { facetConfig: testedFacet }).filters, {
      stock: 'inStock', condition: 'secondhand', formats: ['Vinyl'],
      genres: ['Rock']
    });
  assert.deepEqual(browser.buildVariables({ category: 'used',
    facets: { genre: 'Rock', format: '7"', year: '2020', country: 'Japan' } },
  { facetConfig: testedFacet }).filters, {
    stock: 'inStock', condition: 'secondhand', formats: ['Vinyl'],
    genres: ['Rock'], formatDescriptions: ['7"'], years: [2020], countries: ['Japan']
  });
  assert.throws(() => browser.buildVariables({ category: 'used', facets: { format: 'Album' } },
    { facetConfig: testedFacet }), /Unknown facet value/);
  assert.throws(() => browser.buildVariables({ category: 'used', facets: { year: '20XX' } },
    { facetConfig: testedFacet }), /Unknown facet value/);
  assert.throws(() => browser.buildVariables({ category: 'used', facets: { genre: 'Invented' } },
    { facetConfig: testedFacet }), /Unknown facet value/);
  assert.throws(() => browser.buildVariables({ category: 'sealed', facets: { genre: 'Rock' } },
    { facetConfig: { genre: { ...testedFacet.genre, field: 'unverifiedField' } } }), /Unverified facet/);
  const facetCalls = [];
  const facets = await browser.fetchFacetOptions({ category: 'sealed', facets: { genre: 'Rock' } },
    { config: { facetConfig: testedFacet }, transport: async request => {
      facetCalls.push(request); return filterResponse;
    } });
  assert.match(facetCalls[0].query, /inventoryFiltersPagination/);
  assert.equal(facetCalls[0].variables.pagination.limit, 5);
  assert.deepEqual(facetCalls[0].variables.filters.genres, ['Rock']);
  assert.equal(facets.style, undefined);
  assert.throws(() => browser.parseFacetResponse({ errors: [{ message: 'failure' }] }), /GraphQL filter errors/);

  assert.equal(browser.safeProductPath('https://www.crosstalkrecords.com/release/123/artist-title?ref=x'),
    '/release/123/artist-title');
  assert.equal(browser.safeProductPath('/release/123/artist-title', '123'),
    '/release/123/artist-title');
  assert.equal(browser.safeProductPath('/release/124/other-record', '123'), null);
  assert.equal(browser.safeProductPath('/release/123/artist-title'), '/release/123/artist-title');
  assert.equal(browser.safeImageURL('https://static.common-ground.io/shops/141/media/MissingItem_1080x1080-IqQ6mhW3E.jpg'), null);
  for (const bad of ['javascript:alert(1)', 'https://evil.example/release/123',
    'https://user:pass@www.crosstalkrecords.com/release/123',
    'https://www.crosstalkrecords.com/admin', 'http://www.crosstalkrecords.com/release/123']) {
    assert.equal(browser.safeProductPath(bad), null);
  }
  assert.equal(browser.normalizeItem(item(1), 'sealed').price, 65);
  assert.equal(browser.normalizeItem(item(1, { uri: 'https://www.crosstalkrecords.com/release/1/uri-path' }), 'sealed').path,
    '/release/1/uri-path');
  assert.equal(browser.normalizeItem(item(2, { listings: [item(2).listings[0], {
    secondHand: false, prices: { sale: 55 }, stock: { quantity: 0 }
  }] }), 'sealed').price, 65);
  const multiple = browser.normalizeItem(item(9, { listings: [
    { secondHand: false, prices: { sale: 65 }, stock: { quantity: 1 } },
    { secondHand: false, prices: { sale: 55 }, stock: { quantity: 1 } }
  ] }), 'sealed');
  assert.equal(multiple.price, 55);
  assert.equal(multiple.offerCount, 2);
  assert.equal(browser.normalizeItem(item(3, { listings: [{ secondHand: false,
    prices: { sale: 50 }, stock: { quantity: 0 } }] }), 'sealed'), null);
  // Null is Common Ground's untracked / always-available stock state.
  assert.equal(browser.normalizeItem(item(4, { listings: [{ secondHand: false,
    available: 1760000000000, prices: { sale: 45 }, stock: { quantity: null } }] }), 'sealed').price, 45);
  assert.equal(browser.normalizeItem(item(5), 'used'), null);
  assert.equal(browser.normalizeItem(item(6, { isForbiddenForSale: true }), 'sealed'), null);
  assert.equal(browser.normalizeItem(item(7, { uri: 'https://evil.example/release/7' }), 'sealed'), null);
  assert.equal(browser.normalizeItem(item(10, {
    uri: 'https://www.crosstalkrecords.com/release/12/also-wrong' }), 'sealed'), null);
  assert.equal(browser.normalizeItem(item(8, { data: { title: 'CD', formats: [{ name: 'CD' }] } }), 'sealed'), null);
  assert.equal(browser.normalizeItem(item(11, { data: { ...item(11).data, images: [] } }), 'sealed').image, null);
  assert.equal(browser.normalizeItem(item(13, { data: { ...item(13).data, images: [
    { uri: 'https://static.common-ground.io/shops/141/media/MissingItem_1080x1080-IqQ6mhW3E.jpg' }
  ] } }), 'sealed').path, '/release/13/example-record');
  assert.equal(browser.normalizeItem(item(12, { data: { ...item(12).data, images: [
    { uri: 'https://static.common-ground.io/shops/141/media/MissingItem_1080x1080-IqQ6mhW3E.jpg' },
    { uri: 'https://static.common-ground.io/covers/actual.jpg' }
  ] } }), 'sealed').image, 'https://static.common-ground.io/covers/actual.jpg');
  assert.throws(() => browser.parseResponse({ errors: [{ message: 'GraphQL failure' }] }, 'sealed'), /GraphQL errors/);
  assert.throws(() => browser.parseResponse({ data: { inventoryItems: { items: [] } } }, 'sealed'), /Unexpected/);

  const pages = [
    response([item(101), item(102, { listings: [{ secondHand: false,
      prices: { sale: 50 }, stock: { quantity: 0 } }] }),
    item(104, { data: { ...item(104).data, images: [] } })], true),
    response([item(101), item(103)], false)
  ];
  const calls = [];
  const result = await browser.collectBatch({ category: 'sealed', page: 1 },
    { transport: async ({ variables }) => { calls.push(variables.pagination.page);
      return pages[variables.pagination.page - 1]; }, targetRows: 3 });
  assert.deepEqual(calls, [1, 2]);
  assert.deepEqual(result.rows.map(r => r.id), ['101', '104', '103']);
  assert.equal(result.rows[1].image, null);
  assert.equal(result.hasMore, false);
  assert.equal(result.nextPage, null);
  assert.equal(result.scannedPages, 2);
  await assert.rejects(browser.collectBatch({ category: 'sealed' },
    { transport: async () => ({ errors: [{ message: 'bad query' }] }) }), /GraphQL errors/);
  console.log('Vinyl browser candidate: URL, stock, facets, errors and pagination checks passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
