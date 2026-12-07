const assert = require('node:assert/strict');
const hub = require('./crosstalk-turntables-hub-overlay-rc2-candidate.js');

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.listeners = {};
    this.className = ''; this.textContent = '';
    const classes = new Set();
    this.classList = { add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name) };
  }
  get isConnected() { return Boolean(this.parentNode); }
  appendChild(child) { if (child.parentNode) child.remove(); this.children.push(child); child.parentNode = this; return child; }
  insertBefore(child, sibling) {
    if (child.parentNode) child.remove();
    const index = this.children.indexOf(sibling); assert.notEqual(index, -1);
    this.children.splice(index, 0, child); child.parentNode = this; return child;
  }
  remove() {
    if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
    this.parentNode = null;
  }
  setAttribute(key, value) { (this.attrs ||= {})[key] = String(value); }
  addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
  querySelectorAll(selector) {
    const result = [];
    for (const child of this.children) {
      if (selector === 'img' && child.tagName === 'IMG') result.push(child);
      result.push(...child.querySelectorAll(selector));
    }
    return result;
  }
}
global.document = { createElement: tag => new Element(tag) };
global.window = { location: { origin: 'https://www.crosstalkrecords.com' } };

assert.equal(hub.PRODUCTS.length, 3);
assert.deepEqual(hub.PRODUCTS.map(x => x.itemId), ['6579971905', '1678247042', '1678248048']);
assert.ok(hub.PRODUCTS.every(x => x.productPath === null && x.stockVerified === false));
assert.equal(hub.PRODUCTS[0].label, 'Our starter pick');
assert.match(hub.PRODUCTS[0].lead, /We like how it sounds/);
for (const p of hub.PRODUCTS) {
  assert.equal(hub.productPath(p), null, `${p.model} has no verified store link`);
  assert.ok(p.image.startsWith('https://www.audio-technica.com/media/'));
}
assert.equal(hub.productPath({ itemId: '1678248048', stockVerified: true,
  productPath: '/product/1678248048/at-lp120xbt-usb' }),
  '/product/1678248048/at-lp120xbt-usb');
for (const productPath of [
  'https://other.example/product/1678248048/name', '/product/1678247042/name',
  '/product/1678248048/name?flag=1', 'javascript:alert(1)', '/search?term=AT-LP120'
]) assert.equal(hub.productPath({ itemId: '1678248048', stockVerified: true, productPath }), null);
assert.equal(hub.productPath({ itemId: '1678248048', stockVerified: false,
  productPath: '/product/1678248048/name' }), null, 'unverified stock cannot expose a shop link');

const built = hub.build();
assert.equal(built.id, 'xt-turntables-overlay');
assert.equal(built.attrs['data-xt-turntables-version'], '0.1.1-rc2');
assert.equal(built.querySelectorAll('img').length, 4);
const cards = built.children[1].children[1].children;
assert.deepEqual(cards.map(x => x.attrs['data-model']),
  ['AT-LP60X-BK', 'AT-LPW40WN', 'AT-LP120XBT-USB-BK']);
for (const card of cards) {
  const actions = card.children[1].children.find(x => x.className === 'xt-tt-actions');
  assert.equal(actions.children[0].tagName, 'SPAN', 'no dead purchase anchor');
  assert.match(actions.children[1].href, /^https:\/\/www\.audio-technica\.com\/en-au\//);
  assert.match(actions.children[1].attrs['aria-label'], /manufacturer specifications/);
}
assert.equal(cards[0].children[1].children[0].textContent, 'Our starter pick');
assert.ok(cards.slice(1).every(card => !card.children[1].children.some(x => x.className === 'xt-tt-label')));

function setup(path = '/turntables', imagesLoad = true) {
  const html = new Element('html'), root = new Element('div'), row = new Element('div');
  root.id = 'article'; root.classList.add('turntables'); root.appendChild(row); html.appendChild(root);
  global.document = { readyState: 'complete', documentElement: html,
    head: new Element('head'), createElement: tag => new Element(tag),
    getElementById: id => id === 'article' ? root : null };
  const handlers = {};
  global.window = { location: { pathname: path, origin: 'https://www.crosstalkrecords.com' },
    addEventListener(type, fn) { handlers[type] = fn; } };
  global.MutationObserver = class { constructor(fn) { handlers.mutation = fn; } observe() {} };
  global.Image = class {
    set src(_) { queueMicrotask(() => (imagesLoad ? this.onload : this.onerror)?.()); }
  };
  return { root, row, handlers };
}
async function tick() { await new Promise(resolve => setImmediate(resolve)); }

async function run() {
  const other = setup('/shipping'); hub.start(); await tick();
  assert.equal(other.root.children.length, 1);
  assert.equal(other.row.classList.contains('xt-turntables-original-hidden'), false);
  assert.equal(window.CrosstalkTurntables.status().state, 'inactive');

  const failed = setup('/turntables', false); hub.start(); await tick();
  assert.equal(failed.root.children.length, 1);
  assert.equal(failed.row.classList.contains('xt-turntables-original-hidden'), false);
  assert.equal(window.CrosstalkTurntables.status().state, 'fallback');

  const ready = setup('/turntables'); hub.start(); await tick();
  assert.equal(ready.root.children.length, 2);
  assert.equal(ready.root.children[0].id, 'xt-turntables-overlay');
  assert.equal(ready.row.classList.contains('xt-turntables-original-hidden'), true);
  assert.equal(window.CrosstalkTurntables.status().state, 'ready');
  const extraRow = ready.root.appendChild(new Element('div'));
  ready.handlers.mutation(); await tick();
  assert.equal(extraRow.classList.contains('xt-turntables-original-hidden'), true);
  ready.root.children[0].querySelectorAll('img')[0].listeners.error[0]();
  assert.equal(ready.root.children.length, 2, 'new and original Article rows remain');
  assert.equal(ready.row.classList.contains('xt-turntables-original-hidden'), false);
  assert.equal(extraRow.classList.contains('xt-turntables-original-hidden'), false);
  assert.equal(window.CrosstalkTurntables.status().state, 'fallback');

  // A fresh route transition cleans up a ready mount as well.
  const transition = setup('/turntables'); hub.start(); await tick();
  transition.root.classList.add('turntables');
  window.location.pathname = '/shipping'; transition.handlers.popstate(); await tick();
  assert.equal(transition.row.classList.contains('xt-turntables-original-hidden'), false);
  assert.equal(transition.root.children.length, 1);
  assert.equal(window.CrosstalkTurntables.status().state, 'inactive');
}
run().then(() => console.log('Turntables overlay checks passed')).catch(err => {
  console.error(err); process.exitCode = 1;
});
