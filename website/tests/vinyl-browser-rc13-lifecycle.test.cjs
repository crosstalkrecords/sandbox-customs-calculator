const assert = require('node:assert/strict');
const browser = require('../vinyl-browser-v0.2.2-rc13.js');

function element() {
  const attributes = new Set(), classes = new Set(), listeners = {};
  return { attributes, listeners, hidden: false, textContent: '', innerHTML: '',
    classList: { add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name) },
    setAttribute: name => attributes.add(name), removeAttribute: name => attributes.delete(name),
    hasAttribute: name => attributes.has(name), focus() {},
    addEventListener: (name, listener) => { listeners[name] = listener; },
    removeEventListener: name => { delete listeners[name]; },
    querySelectorAll: () => [] };
}
function article(category) {
  const selectors = new Map([
    ['[data-xt-grid]', element()], ['[data-xt-status]', element()],
    ['[data-xt-message]', element()], ['[data-xt-more]', element()],
    ['[data-xt-scrim]', element()], ['[data-xt-facets]', element()],
    ['[data-xt-open]', element()], ['[data-xt-grip]', element()], ['[data-xt-close]', element()],
    ['[data-xt-facet-fields]', element()], ['[data-xt-clear]', element()],
    ['[data-xt-chips]', element()], ['[data-xt-filter-count]', element()],
    ['[data-xt-view="grid"]', element()], ['[data-xt-view="list"]', element()],
    ['.xt-layout', element()]
  ]);
  const grid = selectors.get('[data-xt-grid]');
  grid.cards = '';
  grid.insertAdjacentHTML = (_where, html) => { grid.cards += html; };
  grid.replaceChildren = () => { grid.cards = ''; };
  const app = element();
  app.querySelector = selector => selectors.get(selector) || null;
  const fallback = element();
  const anchor = { href: 'https://www.crosstalkrecords.com/catalogue?stock=instock&condition=' +
    (category === 'sealed' ? 'new' : 'secondhand') };
  fallback.querySelector = selector => selector === 'a[href]' ? anchor : null;
  fallback.replaceChildren = (...children) => { fallback.children = children; };
  const nativeCollection = element();
  nativeCollection.matches = selector => selector === '.block.mb-gutter-2x.collection';
  const embed = { matches: selector => selector === '.block.embed', nextElementSibling: nativeCollection };
  const column = { matches: selector => selector === '.column', children: [embed, nativeCollection],
    firstElementChild: embed, lastElementChild: nativeCollection };
  embed.parentElement = column;
  const appended = [];
  const root = element();
  root.nodeType = 1;
  root.isConnected = true;
  root.matches = selector => selector === '[data-xt-vinyl-browser]';
  root.getAttribute = name => name === 'data-xt-category' ? category : null;
  root.querySelector = selector => selector === '[data-xt-native-fallback]' ? fallback : null;
  root.parentElement = embed;
  root.appendChild = child => { assert(child === app || child === fallback); appended.push(child); };
  return { root, app, grid, nativeCollection, fallback, anchor, appended };
}

async function settle() { await new Promise(resolve => setImmediate(resolve)); }

async function run() {
  const sealed = article('sealed'), used = article('used');
  const apps = [sealed.app, used.app];
  const listeners = new Map(), requests = [];
  const win = { location: { origin: 'https://www.crosstalkrecords.com', pathname: '/' },
    addEventListener(name, listener) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(listener);
    } };
  let roots = [];
  const docEvents = new Map();
  const doc = { baseURI: 'https://www.crosstalkrecords.com/', body: {}, head: { appendChild() {} },
    getElementById: () => null,
    createElement: tag => tag === 'div' ? apps.shift() : element(),
    addEventListener(name, callback) {
      if (!docEvents.has(name)) docEvents.set(name, new Set());
      docEvents.get(name).add(callback);
    },
    removeEventListener(name, callback) { docEvents.get(name)?.delete(callback); },
    querySelectorAll: selector => selector === '[data-xt-vinyl-browser]' ? roots : [] };
  const observers = [];
  class Observer {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target, options) { assert.equal(target, doc.body); assert.equal(options.subtree, true); }
    trigger(nodes, removedNodes = []) { this.callback([{ addedNodes: nodes, removedNodes }]); }
  }
  const facets = { data: { inventoryFiltersPagination: { filters: [
    { key: 'genres', type: 'string', options: [{ _id: 'Rock', matches: 2 }] }
  ] } } };
  function inventory(category) {
    const id = category === 'new' ? 101 : 202;
    return { data: { inventoryItems: { items: [{ id,
      uri: `https://www.crosstalkrecords.com/release/${id}/record`, type: 'ReleaseItem',
      isForbiddenForSale: false, data: { title: `Record ${id}`,
        artists: [{ name: 'Artist' }], formats: [{ name: 'Vinyl' }],
        images: [{ uri: 'https://static.common-ground.io/covers/test.jpg' }] },
      listings: [{ secondHand: category !== 'new', prices: { sale: 65 },
        stock: { quantity: 1 } }] }], pagination: { hasMore: false } } } };
  }
  global.window = win;
  global.document = doc;
  global.MutationObserver = Observer;
  global.requestAnimationFrame = callback => callback();
  global.fetch = async (_url, options) => {
    const { query, variables } = JSON.parse(options.body);
    requests.push({ query, variables });
    return { ok: true, json: async () => query.includes('inventoryFiltersPagination')
      ? facets : inventory(variables.filters.condition) };
  };
  try {
    const observer = browser.start(); // First script evaluation happens on Home.
    assert.equal(observer, observers[0]);
    assert.equal(observers.length, 1);
    assert.equal((listeners.get('popstate') || []).length, 1);
    assert.equal((listeners.get('pageshow') || []).length, 1);
    assert.equal(requests.length, 0); // No catalogue traffic on other routes.
    assert.equal(browser.start(), observer); // Repeated startup adds no listeners or watchers.
    assert.equal(observers.length, 1);
    assert.equal((listeners.get('popstate') || []).length, 1);

    win.location.pathname = '/newsealed-vinyl';
    roots = [sealed.root];
    observer.trigger([sealed.root]);
    await settle();
    assert.equal(sealed.root.hasAttribute('data-xt-mounted'), true);
    assert.match(sealed.grid.cards, /\/release\/101\/record/);
    assert.equal(sealed.nativeCollection.hasAttribute('data-xt-vinyl-browser-native-hidden'), true);
    assert.deepEqual(sealed.fallback.children, [sealed.anchor]);
    assert.equal(sealed.appended.length, 2);
    assert.equal(docEvents.get('touchstart')?.size, 1);
    const afterSealed = requests.length;
    observer.trigger([sealed.root]);
    await settle();
    assert.equal(requests.length, afterSealed);
    assert.equal(sealed.appended.length, 2);
    sealed.root.isConnected = false;
    observer.trigger([], [sealed.root]);
    assert.equal(docEvents.get('touchstart')?.size, 0);
    sealed.root.isConnected = true;
    observer.trigger([sealed.root]);
    await settle();
    assert.equal(docEvents.get('touchstart')?.size, 1);
    assert.equal(sealed.appended.length, 2); // reattach does not duplicate UI

    win.location.pathname = '/used-vinyl';
    roots = [used.root];
    observer.trigger([{ nodeType: 1, matches: () => false,
      querySelector: selector => selector === '[data-xt-vinyl-browser]' ? used.root : null }]);
    await settle();
    assert.equal(used.root.hasAttribute('data-xt-mounted'), true);
    assert.match(used.grid.cards, /\/release\/202\/record/);
    assert.equal(used.nativeCollection.hasAttribute('data-xt-vinyl-browser-native-hidden'), true);
    assert.equal(used.appended.length, 2);
    const afterUsed = requests.length;

    win.location.pathname = '/newsealed-vinyl';
    roots = [sealed.root];
    listeners.get('popstate')[0]();
    await settle();
    assert.equal(requests.length, afterUsed);
    assert.equal(sealed.appended.length, 2);
    win.location.pathname = '/';
    roots = [];
    listeners.get('pageshow')[0]();
    assert.equal(requests.length, afterUsed);
  } finally {
    delete global.window; delete global.document; delete global.MutationObserver;
    delete global.requestAnimationFrame; delete global.fetch;
  }
  console.log('Vinyl browser candidate: Home/Article SPA transitions and single lifecycle passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
