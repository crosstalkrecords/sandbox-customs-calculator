const assert = require('node:assert/strict');
const homeCard = require('./crosstalk-turntables-home-card-rc3-candidate.js');
class Element {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {};
    this.className = ''; this.textContent = ''; this.listeners = {}; }
  get isConnected() { return Boolean(this.parentNode); }
  appendChild(child) { this.children.push(child); child.parentNode = this; return child; }
  insertBefore(child, sibling) {
    const index = this.children.indexOf(sibling); assert.notEqual(index, -1);
    this.children.splice(index, 0, child); child.parentNode = this; return child;
  }
  remove() {
    if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
    this.parentNode = null;
  }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  querySelector(selector) {
    if (selector === '.block.collection') return this.children.find(x => x.className === 'block collection') || null;
    if (selector === 'img') {
      for (const child of this.children) {
        if (child.tagName === 'IMG') return child;
        const nested = child.querySelector(selector); if (nested) return nested;
      }
    }
    return null;
  }
}
global.document = { createElement: tag => new Element(tag) };
global.window = { location: { origin: 'https://www.crosstalkrecords.com', pathname: '/' } };
const routes = [
  { id: '6579971905', path: '/product/6579971905/lp60x' },
  { id: '1678247042', path: '/product/1678247042/lpw40wn' },
  { id: '1678248048', path: '/product/1678248048/lp120xbt-usb' }
];
const proof = { overlayVersion: '0.1.1-rc2', linkedPaths: routes.map(item => item.path) };
window.CrosstalkTurntables = { version: '0.1.1-rc2' };
assert.equal(homeCard.gate(), false);
assert.equal(homeCard.gate(true, routes), false, 'old Article alone is insufficient');
assert.equal(homeCard.gate(true, routes, proof), true);
assert.equal(homeCard.gate(true, routes.slice(0, 2), proof), false);
assert.equal(homeCard.gate(true, [...routes.slice(0, 2),
  { id: '1678248048', path: '/product/999/lp120' }], proof), false);
assert.equal(homeCard.gate(true, routes, { ...proof, linkedPaths: routes.map((x, i) =>
  i === 1 ? '/product/999/wrong' : x.path) }), false);
assert.equal(homeCard.gate(true, routes, { ...proof, overlayVersion: 'older' }), false);
assert.equal(homeCard.safeProductPath('https://evil.example/product/6579971905/lp60', '6579971905'), null);
assert.equal(homeCard.safeProductPath('/product/6579971905/lp60?cache=1', '6579971905'), null);
const card = homeCard.buildCard();
assert.equal(card.id, 'xt-turntables-home-card');
assert.equal(card.children[0].children[3].href, '/turntables');
assert.equal(card.querySelector('img').src.includes('audio-technica.com/media/'), true);

const renderedCards = routes.map(item => ({ querySelector: () => ({
  getAttribute: () => item.path
}) }));
const renderedDocument = { defaultView: { CrosstalkTurntables: {
  version: '0.1.1-rc2', status: () => ({ state: 'ready' })
} }, querySelector: () => ({ getAttribute: () => '0.1.1-rc2', querySelectorAll: () => renderedCards }) };
assert.equal(homeCard.verifyRenderedHub(renderedDocument, routes), true);
assert.equal(homeCard.verifyRenderedHub({ ...renderedDocument,
  defaultView: { CrosstalkTurntables: { version: '0.1.1-rc2', status: () => ({ state: 'fallback' }) } }
}, routes), false);
assert.equal(homeCard.verifyRenderedHub({ ...renderedDocument,
  querySelector: () => ({ getAttribute: () => '0.1.1-rc2', querySelectorAll: () => renderedCards.slice(0, 2) })
}, routes), false);
assert.equal(homeCard.verifyRenderedHub({ ...renderedDocument,
  querySelector: () => ({ getAttribute: () => 'older', querySelectorAll: () => renderedCards })
}, routes), false);

function setup(path = '/', hubExists = true, photoLoads = true) {
  const html = new Element('html'), article = new Element('div'), collection = new Element('div');
  collection.className = 'block collection'; article.appendChild(collection); html.appendChild(article);
  global.document = { readyState: 'complete', documentElement: html, head: new Element('head'),
    createElement: tag => new Element(tag), getElementById: () => null,
    querySelector: selector => selector === '#article.homepage' ? article : null };
  global.window = { location: { origin: 'https://www.crosstalkrecords.com', pathname: path },
    CrosstalkTurntables: { version: '0.1.1-rc2' },
    handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; } };
  global.MutationObserver = class { observe() {} };
  global.Image = class { set src(_) { queueMicrotask(() => (photoLoads ? this.onload : this.onerror)?.()); } };
  global.DOMParser = class { parseFromString() { return { querySelector: () => hubExists ? {} : null }; } };
  let fetchCount = 0;
  global.fetch = async () => {
    fetchCount++;
    return { ok: hubExists, url: 'https://www.crosstalkrecords.com/turntables',
      headers: { get: () => 'text/html' }, text: async () => '<div id="article" class="turntables"></div>' };
  };
  return { article, collection, fetchCount: () => fetchCount };
}
async function tick() { await new Promise(resolve => setImmediate(resolve)); }
async function run() {
  const disabled = setup(); homeCard.start(); await tick();
  assert.equal(disabled.article.children.length, 1);
  assert.equal(disabled.fetchCount(), 0, 'default gate makes no network request');
  assert.equal(window.CrosstalkTurntablesHome.status().state, 'dormant');

  const missingHub = setup('/', false); homeCard.start({ ready: true, routes, proof }); await tick();
  assert.equal(missingHub.article.children.length, 1);
  assert.equal(window.CrosstalkTurntablesHome.status().state, 'fallback');

  const ready = setup(); homeCard.start({ ready: true, routes, proof }); await tick();
  assert.equal(ready.article.children.length, 2);
  assert.equal(ready.article.children[0].id, 'xt-turntables-home-card');
  assert.equal(ready.article.children[1], ready.collection, 'native Collection remains');
  assert.equal(window.CrosstalkTurntablesHome.status().state, 'ready');
  window.location.pathname = '/shipping'; window.handlers.popstate(); await tick();
  assert.equal(ready.article.children.length, 1);
  assert.equal(window.CrosstalkTurntablesHome.status().state, 'dormant');

  const failedPhoto = setup('/', true, false); homeCard.start({ ready: true, routes, proof }); await tick();
  assert.equal(failedPhoto.article.children.length, 1);
  assert.equal(window.CrosstalkTurntablesHome.status().state, 'fallback');
}
run().then(() => console.log('Turntables home card checks passed')).catch(error => {
  console.error(error); process.exitCode = 1;
});
