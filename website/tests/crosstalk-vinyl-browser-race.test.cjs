const assert = require('node:assert/strict');
const browser = require('./crosstalk-vinyl-browser-candidate.js');

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
function item(id) {
  return { id, uri: `https://www.crosstalkrecords.com/release/${id}/record`,
    type: 'ReleaseItem', isForbiddenForSale: false,
    data: { title: `Record ${id}`, artists: [{ name: 'Artist' }],
      images: [], formats: [{ name: 'Vinyl' }] },
    listings: [{ secondHand: false, prices: { sale: 65 }, stock: { quantity: 1 } }] };
}
function response(id) {
  return { data: { inventoryItems: { items: [item(id)], pagination: { hasMore: false } } } };
}
const facetResponse = { data: { inventoryFiltersPagination: { pages: 1, filters: [
  { key: 'genres', type: 'string', options: [{ _id: 'Rock', matches: 12 }] },
  { key: 'styles', type: 'string', options: [{ _id: 'Punk', matches: 6 }] }
] } } };
function element() {
  const listeners = {};
  const classes = new Set();
  return { listeners, hidden: false, textContent: '', innerHTML: '',
    classList: { add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name) },
    setAttribute() {}, removeAttribute() {}, focus() {},
    addEventListener: (name, listener) => { listeners[name] = listener; },
    querySelectorAll: () => [] };
}
function mountFixture(transport) {
  const grid = element();
  grid.cards = '';
  grid.insertAdjacentHTML = (_where, html) => { grid.cards += html; };
  grid.replaceChildren = () => { grid.cards = ''; };
  const fallback = element();
  const anchor = { href: 'https://www.crosstalkrecords.com/catalogue?stock=instock&condition=new' };
  fallback.querySelector = selector => selector === 'a[href]' ? anchor : null;
  const selectors = new Map([
    ['[data-xt-grid]', grid], ['[data-xt-status]', element()],
    ['[data-xt-message]', element()], ['[data-xt-more]', element()],
    ['[data-xt-scrim]', element()], ['[data-xt-facets]', element()],
    ['[data-xt-open]', element()], ['[data-xt-close]', element()],
    ['[data-xt-facet-fields]', element()], ['[data-xt-clear]', element()],
    ['.xt-layout', element()]
  ]);
  const app = element();
  app.querySelector = selector => selectors.get(selector) || null;
  const root = { getAttribute: name => name === 'data-xt-category' ? 'sealed' : null,
    querySelector: selector => selector === '[data-xt-native-fallback]' ? fallback : null,
    setAttribute() {}, appendChild(child) { assert.equal(child, app); } };
  global.window = { location: { origin: 'https://www.crosstalkrecords.com' } };
  global.document = { baseURI: 'https://www.crosstalkrecords.com/newsealed-vinyl',
    getElementById: () => null, createElement: tag => tag === 'div' ? app : element(),
    head: { appendChild() {} } };
  return { instance: browser.mount(root, { transport }), fallback, grid,
    status: selectors.get('[data-xt-status]'), more: selectors.get('[data-xt-more]'),
    fields: selectors.get('[data-xt-facet-fields]'), clear: selectors.get('[data-xt-clear]') };
}
async function settle() { await new Promise(resolve => setImmediate(resolve)); }

async function run() {
  const pending = [];
  const transport = ({ query, variables, signal }) => {
    if (query.includes('inventoryFiltersPagination')) return Promise.resolve(facetResponse);
    const task = deferred();
    pending.push({ ...task, signal, variables });
    return task.promise;
  };
  const { instance, fallback, grid, status, more, fields, clear } = mountFixture(transport);
  assert(instance);
  assert.equal(pending.length, 1);
  assert.equal(fallback.hidden, false);
  await settle(); // Account facet options arrive while the first grid is loading.
  assert.match(fields.innerHTML, /Rock/);
  assert.match(fields.innerHTML, /Punk/);
  assert.doesNotMatch(fields.innerHTML, /12 records|6 records/);

  fields.listeners.change({ target: { getAttribute: () => 'genre', value: 'Rock' } });
  assert.equal(pending.length, 2);
  assert.equal(pending[0].signal.aborted, true);
  assert.deepEqual(pending[1].variables.filters.genres, ['Rock']);
  pending[1].resolve(response(202));
  await settle();
  assert.match(grid.cards, /\/release\/202\/record/);
  assert.equal(fallback.hidden, true);
  pending[0].resolve(response(101)); // A transport may complete after abort.
  await settle();
  assert.doesNotMatch(grid.cards, /\/release\/101\/record/);
  assert.equal(status.textContent, '1 records shown');

  clear.listeners.click();
  assert.equal(pending[2].variables.filters.genres, undefined);
  assert.equal(grid.cards, '');
  assert.equal(fallback.hidden, false);
  pending[2].reject(new Error('Network failure'));
  await settle();
  assert.equal(status.textContent, 'Catalogue temporarily unavailable');
  assert.equal(more.textContent, 'Try again');
  assert.equal(more.hidden, false);
  more.listeners.click();
  pending[3].resolve(response(303));
  await settle();
  assert.match(grid.cards, /\/release\/303\/record/);
  assert.equal(fallback.hidden, true);

  // A slow metadata response must not replace the latest filter choices.
  let metadataCall = 0;
  const staleMetadata = deferred();
  const staleTransport = ({ query }) => {
    if (!query.includes('inventoryFiltersPagination')) return new Promise(() => {});
    metadataCall++;
    if (metadataCall === 2) return staleMetadata.promise;
    if (metadataCall === 3) return Promise.resolve({ data: { inventoryFiltersPagination: {
      filters: [{ key: 'genres', type: 'string', options: [{ _id: 'Jazz', matches: 3 }] }]
    } } });
    return Promise.resolve(facetResponse);
  };
  const other = mountFixture(staleTransport);
  await settle();
  other.fields.listeners.change({ target: { getAttribute: () => 'genre', value: 'Rock' } });
  other.instance.reload(); // A newer metadata request supersedes the slow one.
  await settle();
  assert.match(other.fields.innerHTML, /Jazz/);
  staleMetadata.resolve(facetResponse);
  await settle();
  assert.match(other.fields.innerHTML, /Jazz/);
  assert.doesNotMatch(other.fields.innerHTML, /Punk/);
  delete global.window;
  delete global.document;
  console.log('Vinyl browser candidate: stale requests, fallback and retry checks passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
