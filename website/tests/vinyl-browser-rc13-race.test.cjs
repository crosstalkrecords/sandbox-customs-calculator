const assert = require('node:assert/strict');
const browser = require('../vinyl-browser-v0.2.2-rc13.js');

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
  { key: 'styles', type: 'string', options: [{ _id: 'Punk', matches: 6 }] },
  { key: 'countries', type: 'string', options: [{ _id: 'Japan', matches: 5 }] }
] } } };
function element() {
  const listeners = {};
  const classes = new Set();
  const attributes = new Map();
  return { listeners, hidden: false, textContent: '', innerHTML: '', children: [],
    classList: { add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name) },
    setAttribute(name, value) { attributes.set(name, value); },
    removeAttribute(name) { attributes.delete(name); },
    getAttribute(name) { return attributes.get(name); },
    focus() {},
    append(...nodes) { this.children.push(...nodes); },
    addEventListener: (name, listener) => { listeners[name] = listener; },
    removeEventListener: name => { delete listeners[name]; },
    querySelectorAll: () => [] };
}
function mountFixture(transport, { pathname = '/newsealed-vinyl', category = 'sealed',
  exactLayout = true, mobile = false } = {}) {
  const grid = element();
  grid.cards = '';
  grid.contains = () => true;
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
    ['[data-xt-open]', element()], ['[data-xt-grip]', element()], ['[data-xt-close]', element()],
    ['[data-xt-facet-fields]', element()], ['[data-xt-clear]', element()],
    ['[data-xt-chips]', element()], ['[data-xt-filter-count]', element()],
    ['[data-xt-view="grid"]', element()], ['[data-xt-view="list"]', element()],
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
  const media = { matches: mobile };
  global.window = { location: { origin: 'https://www.crosstalkrecords.com', pathname },
    matchMedia: () => media };
  global.document = { baseURI: 'https://www.crosstalkrecords.com/newsealed-vinyl',
    getElementById: () => null, createElement: tag => tag === 'div' ? app : element(),
    head: { appendChild() {} }, body: { style: { overflow: 'visible' } },
    addEventListener() {}, removeEventListener() {} };
  return { instance: browser.mount(root, { transport }), fallback, anchor, appended, grid,
    app, media, panel: selectors.get('[data-xt-facets]'), open: selectors.get('[data-xt-open]'),
    chips: selectors.get('[data-xt-chips]'), count: selectors.get('[data-xt-filter-count]'),
    gridView: selectors.get('[data-xt-view="grid"]'), listView: selectors.get('[data-xt-view="list"]'),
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
  assert.match(anchor.textContent, /Browse new vinyl in the standard catalogue/);
  assert.equal(pending.length, 1);
  assert.equal(fallback.hidden, true);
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
  assert.equal(fallback.hidden, true);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true);
  assert.equal(otherCollection.hasAttribute(hiddenMarker), false);
  pending[0].reject(new Error('Late failure after abort'));
  await settle();
  assert.equal(status.textContent, '1 records shown');
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true);
  assert.equal(fallback.hidden, true);

  clear.listeners.click();
  assert.equal(pending[2].variables.filters.genres, undefined);
  assert.equal(grid.cards, '');
  assert.equal(fallback.hidden, true);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true); // Keep hidden while loading.
  pending[2].reject(new Error('Network failure'));
  await settle();
  assert.equal(status.textContent, 'Catalogue temporarily unavailable');
  assert.equal(grid.hidden, true);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), false);
  assert.equal(fallback.hidden, false); // Request failure restores fallback.
  assert.deepEqual(fallback.children, [anchor]); // Failure restores the Collection, not another link.
  assert.equal(more.textContent, 'Try again');
  assert.equal(more.hidden, false);
  more.listeners.click();
  pending[3].resolve(response(303));
  await settle();
  assert.match(grid.cards, /\/release\/303\/record/);
  assert.equal(fallback.hidden, true);
  assert.equal(grid.hidden, false);
  assert.equal(nativeCollection.hasAttribute(hiddenMarker), true);

  const empty = mountFixture(({ query }) => Promise.resolve(query.includes('inventoryFiltersPagination')
    ? facetResponse : { data: { inventoryItems: { items: [{ ...item(500),
      listings: [{ secondHand: false, prices: { sale: 65 }, stock: { quantity: 0 } }] }],
      pagination: { hasMore: false } } } }));
  await settle();
  assert.equal(empty.nativeCollection.hasAttribute(hiddenMarker), true);
  assert.equal(empty.fallback.hidden, true);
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
  assert.equal(filteredEmpty.fallback.hidden, true);
  assert.match(filteredEmpty.message.innerHTML, /No records matched these filters/);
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
  assert.match(limited.message.textContent, /No records loaded yet\. Try loading more/);
  assert.doesNotMatch(limited.message.textContent, /No records matched/);
  assert.equal(limited.fallback.hidden, true);
  assert.equal(limited.more.hidden, false); // no early dead end while CG has more pages
  assert.equal(limited.nativeCollection.hasAttribute(hiddenMarker), true);

  const used = mountFixture(({ query }) => Promise.resolve(query.includes('inventoryFiltersPagination')
    ? facetResponse : { data: { inventoryItems: { items: [], pagination: { hasMore: false } } } }),
  { category: 'used', pathname: '/used-vinyl' });
  await settle();
  assert.equal(used.anchor.href,
    'https://www.crosstalkrecords.com/catalogue?stock=instock&condition=secondhand');
  assert.match(used.anchor.textContent, /Browse used vinyl in the standard catalogue/);
  assert.deepEqual(used.fallback.children, [used.anchor]);
  assert.equal(used.fallback.hidden, true);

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

  // The full-width toolbar changes presentation without changing stock queries.
  const toolbarRequests = [];
  const toolbar = mountFixture(({ query, variables }) => {
    toolbarRequests.push({ query, variables });
    return Promise.resolve(query.includes('inventoryFiltersPagination')
      ? facetResponse : response(901));
  });
  await settle();
  assert.match(toolbar.app.innerHTML, /Recently added/);
  assert.match(toolbar.app.innerHTML, /<select data-xt-sort>/);
  assert.match(toolbar.app.innerHTML, /data-xt-view="grid"/);
  assert.match(toolbar.grid.cards, /\/release\/901\/record/);
  const brokenCard = element();
  brokenCard.querySelector = selector => ({ textContent: selector === '.xt-artist'
    ? 'Example Artist' : 'An Actual Record' });
  let replacement;
  const failedImage = { matches: selector => selector === 'img.xt-cover',
    closest: () => brokenCard, replaceWith(node) { replacement = node; } };
  toolbar.grid.listeners.error({ target: failedImage });
  assert.equal(replacement.className, 'xt-cover xt-cover-missing');
  assert.deepEqual(replacement.children.map(node => node.textContent),
    ['Cover unavailable', 'Example Artist', 'An Actual Record']);
  assert.equal(brokenCard.classList.contains('xt-no-image'), true);
  const originalCards = toolbar.grid.cards, beforeView = toolbarRequests.length;
  toolbar.listView.listeners.click();
  assert.equal(toolbar.grid.classList.contains('xt-list'), true);
  assert.equal(toolbar.listView.getAttribute('aria-pressed'), 'true');
  assert.equal(toolbar.gridView.getAttribute('aria-pressed'), 'false');
  assert.equal(toolbar.grid.cards, originalCards);
  toolbar.gridView.listeners.click();
  assert.equal(toolbar.grid.classList.contains('xt-list'), false);
  assert.equal(toolbarRequests.length, beforeView); // no re-query or partial sort
  toolbar.open.listeners.click({ detail: 0 });
  assert.equal(toolbar.panel.classList.contains('xt-inline-open'), true);
  assert.equal(toolbar.panel.classList.contains('xt-open'), false);
  assert.equal(toolbar.open.getAttribute('aria-expanded'), 'true');
  assert.equal(global.document.body.style.overflow, 'visible');
  toolbar.open.listeners.click({ detail: 0 });
  assert.equal(toolbar.panel.classList.contains('xt-inline-open'), false);
  assert.equal(toolbar.open.getAttribute('aria-expanded'), 'false');
  toolbar.open.listeners.click({ detail: 0 });
  toolbar.app.listeners.keydown({ key: 'Escape' });
  assert.equal(toolbar.panel.classList.contains('xt-inline-open'), false);

  toolbar.fields.listeners.change({ target: { getAttribute: () => 'genre', value: 'Rock' } });
  await settle();
  assert.match(toolbar.chips.innerHTML, /Genre: Rock ×/);
  assert.equal(toolbar.count.textContent, '1');
  assert.equal(toolbar.open.getAttribute('aria-label'), 'Filters, 1 active');
  toolbar.fields.listeners.change({ target: { getAttribute: () => 'country', value: 'Japan' } });
  await settle();
  assert.match(toolbar.chips.innerHTML, /Genre: Rock ×/);
  assert.match(toolbar.chips.innerHTML, /Country: Japan ×/);
  assert.equal(toolbar.count.textContent, '2');
  assert.deepEqual(toolbarRequests.filter(request => request.query.includes('inventoryItems')).at(-1)
    .variables.filters, { stock: 'inStock', condition: 'new', formats: ['Vinyl'],
      genres: ['Rock'], countries: ['Japan'] });
  const countryChip = { hasAttribute: () => false,
    getAttribute: name => name === 'data-xt-remove' ? 'country' : 'Japan', focus() {} };
  toolbar.chips.listeners.click({ target: { closest: () => countryChip } });
  await settle();
  assert.match(toolbar.chips.innerHTML, /Genre: Rock ×/);
  assert.doesNotMatch(toolbar.chips.innerHTML, /Country: Japan ×/);
  assert.equal(toolbar.count.textContent, '1');
  assert.deepEqual(toolbarRequests.filter(request => request.query.includes('inventoryItems')).at(-1)
    .variables.filters.genres, ['Rock']);
  assert.equal(toolbarRequests.filter(request => request.query.includes('inventoryItems')).at(-1)
    .variables.filters.countries, undefined);
  toolbar.chips.listeners.click({ target: { closest: () => ({
    hasAttribute: name => name === 'data-xt-clear-chip' }) } });
  await settle();
  assert.equal(toolbar.chips.hidden, true);
  assert.equal(toolbar.count.hidden, true);
  assert.equal(toolbar.open.getAttribute('aria-label'), 'Filters');
  assert.equal(toolbarRequests.filter(request => request.query.includes('inventoryItems')).at(-1)
    .variables.filters.genres, undefined);

  const noMetadata = mountFixture(({ query }) => query.includes('inventoryFiltersPagination')
    ? Promise.reject(new Error('Metadata unavailable')) : Promise.resolve(response(903)));
  await settle();
  assert.match(noMetadata.grid.cards, /\/release\/903\/record/);
  assert.equal(noMetadata.panel.hidden, true);
  assert.equal(noMetadata.open.hidden, true);
  assert.equal(noMetadata.fallback.hidden, true);
  noMetadata.listView.listeners.click();
  assert.equal(noMetadata.grid.classList.contains('xt-list'), true);

  const coverless = mountFixture(({ query }) => Promise.resolve(
    query.includes('inventoryFiltersPagination') ? facetResponse :
      { data: { inventoryItems: { items: [{ ...item(904),
        data: { ...item(904).data, images: [] } }], pagination: { hasMore: false } } } }));
  await settle();
  assert.match(coverless.grid.cards, /\/release\/904\/record/);
  assert.match(coverless.grid.cards, /xt-card xt-no-image/);
  assert.match(coverless.grid.cards, /Cover unavailable/);
  assert.doesNotMatch(coverless.grid.cards, /MissingItem/);
  assert.equal(coverless.fallback.hidden, true);

  const phone = mountFixture(({ query }) => Promise.resolve(
    query.includes('inventoryFiltersPagination') ? facetResponse : response(902)), { mobile: true });
  await settle();
  phone.open.listeners.click({ detail: 0 });
  assert.equal(phone.panel.classList.contains('xt-open'), true);
  assert.equal(phone.panel.classList.contains('xt-inline-open'), false);
  assert.equal(global.document.body.style.overflow, 'hidden');
  phone.media.matches = false;
  phone.instance.syncVisibility();
  assert.equal(phone.panel.classList.contains('xt-open'), false);
  assert.equal(global.document.body.style.overflow, 'visible');
  phone.instance.detachGestures();
  delete global.window;
  delete global.document;
  console.log('Vinyl browser candidate: stale requests, fallback and retry checks passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
