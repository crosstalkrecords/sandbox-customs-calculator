const assert = require('node:assert/strict');
const browser = require('../vinyl-browser-v0.1.8-rc9.js');

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
function item(id) {
  return { id, uri: `https://www.crosstalkrecords.com/release/${id}/record`,
    type: 'ReleaseItem', isForbiddenForSale: false,
    data: { title: `Record ${id}`, artists: [{ name: 'Artist' }],
      images: [{ uri: 'https://static.common-ground.io/covers/example.jpg' }],
      formats: [{ name: 'Vinyl' }] },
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
function mountFixture(transport, { pathname = '/newsealed-vinyl', category = 'sealed', exactLayout = true } = {}) {
  const grid = element();
  grid.cards = '';
  grid.insertAdjacentHTML = (_where, html) => { grid.cards += html; };
  grid.replaceChildren = () => { grid.cards = ''; };
  const fallback = element();
  const anchor = { href: 'https://www.crosstalkrecords.com/catalogue?stock=instock&condition=' +
    (category === 'used' ? 'secondhand' : 'new'), textContent: 'Original native link' };
  fallback.querySelector = selector => selector === 'a[href]' ? anchor : null;
  fallback.replaceChildren = (...children) => { fallback.children = children; };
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
  function collection() {
    const node = element(), attributes = new Set();
    node.matches = selector => selector === '.block.mb-gutter-2x.collection';
    node.setAttribute = name => attributes.add(name);
    node.removeAttribute = name => attributes.delete(name);
    node.hasAttribute = name => attributes.has(name);
    return node;
  }
  const nativeCollection = collection(), otherCollection = collection();
  const embed = { matches: selector => selector === '.block.embed', nextElementSibling: nativeCollection };
  const column = { matches: selector => selector === '.column',
    children: exactLayout ? [embed, nativeCollection] : [embed, nativeCollection, otherCollection],
    firstElementChild: embed, lastElementChild: exactLayout ? nativeCollection : otherCollection };
  embed.parentElement = column;
  const appended = [];
  const root = { getAttribute: name => name === 'data-xt-category' ? category : null,
    querySelector: selector => selector === '[data-xt-native-fallback]' ? fallback : null,
    parentElement: embed, setAttribute() {}, appendChild(child) {
      assert(child === app || child === fallback); appended.push(child);
    } };
  global.window = { location: { origin: 'https://www.crosstalkrecords.com', pathname } };
  global.document = { baseURI: 'https://www.crosstalkrecords.com/newsealed-vinyl',
    getElementById: () => null, createElement: tag => tag === 'div' ? app : element(),
    head: { appendChild() {} }, addEventListener() {}, removeEventListener() {} };
  return { instance: browser.mount(root, { transport }), fallback, anchor, appended, grid,
    status: selectors.get('[data-xt-status]'), more: selectors.get('[data-xt-more]'),
    message: selectors.get('[data-xt-message]'),
    fields: selectors.get('[data-xt-facet-fields]'), clear: selectors.get('[data-xt-clear]'),
    nativeCollection, otherCollection };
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
  const { instance, fallback, anchor, appended, grid, status, more, fields, clear,
    nativeCollection, otherCollection } = mountFixture(transport);
  const hiddenMarker = 'data-xt-vinyl-browser-native-hidden';
  assert(instance);
  assert.equal(appended.length, 2);
  assert.equal(appended[1], fallback);
  assert.deepEqual(fallback.children, [anchor]); // One validated native link throughout.
  assert.equal(anchor.href, 'https://www.crosstalkrecords.com/catalogue?stock=instock&condition=new');
  assert.match(anchor.textContent, /Full new vinyl catalogue — includes records awaiting cover photos/);
  assert.equal(pending.length, 1);
  assert.equal(fallback.hidden, false);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true); // No purple placeholder flash while loading.
  await settle(); // Account facet options arrive while the first grid is loading.
  assert.match(fields.innerHTML, /Rock/);
  assert.doesNotMatch(fields.innerHTML, /Punk|Any style|>Style</);
  assert.doesNotMatch(fields.innerHTML, /12 records|6 records/);

  fields.listeners.change({ target: { getAttribute: () => 'genre', value: 'Rock' } });
  assert.equal(pending.length, 2);
  assert.equal(pending[0].signal.aborted, true);
  assert.deepEqual(pending[1].variables.filters.genres, ['Rock']);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true); // No unfiltered flash.
  pending[1].resolve(response(202));
  await settle();
  assert.match(grid.cards, /\/release\/202\/record/);
  assert.doesNotMatch(grid.cards, /xt-condition|>New</); // Page context carries condition.
  assert.equal(fallback.hidden, false);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true);
  assert.equal(otherCollection.hasAttribute(hiddenMarker), false);
  pending[0].reject(new Error('Late failure after abort'));
  await settle();
  assert.equal(status.textContent, '1 records shown');
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true);
  assert.equal(fallback.hidden, false);

  clear.listeners.click();
  assert.equal(pending[2].variables.filters.genres, undefined);
  assert.equal(grid.cards, '');
  assert.equal(fallback.hidden, false);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true); // Keep hidden while loading.
  pending[2].reject(new Error('Network failure'));
  await settle();
  assert.equal(status.textContent, 'Catalogue temporarily unavailable');
  assert.equal(grid.hidden, true);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), false);
  assert.equal(fallback.hidden, false);
  assert.deepEqual(fallback.children, [anchor]); // Failure restores the Collection, not another link.
  assert.equal(more.textContent, 'Try again');
  assert.equal(more.hidden, false);
  more.listeners.click();
  pending[3].resolve(response(303));
  await settle();
  assert.match(grid.cards, /\/release\/303\/record/);
  assert.equal(fallback.hidden, false);
  assert.equal(grid.hidden, false);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true);

  const empty = mountFixture(({ query }) => Promise.resolve(query.includes('inventoryFiltersPagination')
    ? facetResponse : { data: { inventoryItems: { items: [{ ...item(500),
      listings: [{ secondHand: false, prices: { sale: 65 }, stock: { quantity: 0 } }] }],
      pagination: { hasMore: false } } } }));
  await settle();
  assert.equal(empty.nativeCollection.hasAttribute(hiddenMarker), true);
  assert.equal(empty.fallback.hidden, false);
  assert.equal(empty.grid.hidden, true);
  assert.doesNotMatch(empty.message.textContent, /standard catalogue/i);

  const filteredPending = [];
  const filteredEmpty = mountFixture(({ query, variables }) => {
    if (query.includes('inventoryFiltersPagination')) return Promise.resolve(facetResponse);
    const task = deferred(); filteredPending.push({ ...task, variables }); return task.promise;
  });
  await settle();
  filteredPending[0].resolve(response(601));
  await settle();
  filteredEmpty.fields.listeners.change({ target: { getAttribute: () => 'genre', value: 'Rock' } });
  filteredPending[1].resolve({ data: { inventoryItems: { items: [], pagination: { hasMore: false } } } });
  await settle();
  assert.equal(filteredEmpty.grid.hidden, true);
  assert.equal(filteredEmpty.nativeCollection.hasAttribute(hiddenMarker), true);
  assert.equal(filteredEmpty.fallback.hidden, false);
  assert.match(filteredEmpty.message.innerHTML, /No records with cover images matched these filters/);
  assert.match(filteredEmpty.message.innerHTML, /data-xt-empty-clear/);
  assert.doesNotMatch(filteredEmpty.message.innerHTML, /standard catalogue/i);
  filteredEmpty.message.listeners.click({ target: { closest: selector =>
    selector === '[data-xt-empty-clear]' ? {} : null } });
  assert.equal(filteredPending[2].variables.filters.genres, undefined);
  assert.equal(filteredEmpty.nativeCollection.hasAttribute(hiddenMarker), true);
  filteredPending[2].resolve(response(602));
  await settle();
  assert.equal(filteredEmpty.nativeCollection.hasAttribute(hiddenMarker), true);

  const limited = mountFixture(({ query }) => Promise.resolve(query.includes('inventoryFiltersPagination')
    ? facetResponse : { data: { inventoryItems: { items: [], pagination: { hasMore: true } } } }));
  await settle();
  assert.equal(limited.more.hidden, false);
  limited.more.listeners.click();
  await settle();
  assert.match(limited.message.textContent, /No records with cover images loaded from these pages/);
  assert.doesNotMatch(limited.message.textContent, /No records with cover images matched/);
  assert.equal(limited.fallback.hidden, false);
  assert.equal(limited.nativeCollection.hasAttribute(hiddenMarker), true);

  const used = mountFixture(({ query }) => Promise.resolve(query.includes('inventoryFiltersPagination')
    ? facetResponse : { data: { inventoryItems: { items: [], pagination: { hasMore: false } } } }),
  { category: 'used', pathname: '/used-vinyl' });
  await settle();
  assert.equal(used.anchor.href,
    'https://www.crosstalkrecords.com/catalogue?stock=instock&condition=secondhand');
  assert.match(used.anchor.textContent, /Full used vinyl catalogue — includes records awaiting cover photos/);
  assert.deepEqual(used.fallback.children, [used.anchor]);
  assert.equal(used.fallback.hidden, false);

  for (const options of [{ pathname: '/shipping' }, { exactLayout: false }]) {
    const unrelated = mountFixture(({ query }) => Promise.resolve(query.includes('inventoryFiltersPagination')
      ? facetResponse : response(404)), options);
    await settle();
    assert.match(unrelated.grid.cards, /\/release\/404\/record/);
    assert.equal(unrelated.nativeCollection.hasAttribute(hiddenMarker), false);
    assert.equal(unrelated.otherCollection.hasAttribute(hiddenMarker), false);
  }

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
