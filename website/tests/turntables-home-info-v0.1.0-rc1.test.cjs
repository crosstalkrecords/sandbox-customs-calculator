const assert = require('node:assert/strict');
const homeInfo = require('../turntables-home-info-v0.1.0-rc1.js');

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {};
    this.className = ''; this.textContent = '';
  }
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
  querySelector(selector) {
    if (selector === '.block.collection') return this.children.find(x => x.className === 'block collection') || null;
    return null;
  }
}
global.document = { createElement: tag => new Element(tag) };
global.window = { location: { origin: 'https://www.crosstalkrecords.com', pathname: '/' },
  CrosstalkTurntables: { version: '0.1.1-rc2' } };
const proof = { overlayVersion: '0.1.1-rc2', inspected: true };
assert.equal(homeInfo.gate(), false, 'no card by default');
assert.equal(homeInfo.gate(true), false, 'no manual proof');
assert.equal(homeInfo.gate(true, { ...proof, inspected: false }), false);
assert.equal(homeInfo.gate(true, { ...proof, overlayVersion: 'old' }), false);
assert.equal(homeInfo.gate(true, proof), true);
window.CrosstalkTurntables.version = 'old';
assert.equal(homeInfo.gate(true, proof), false, 'matching loader is required');
window.CrosstalkTurntables.version = '0.1.1-rc2';
const card = homeInfo.buildCard();
assert.equal(card.id, 'xt-turntables-home-info');
assert.equal(card.children[1].href, '/turntables');
assert.equal(card.children[0].children[2].textContent,
  'Compare three Audio-Technica models and their features.');
assert.equal(card.children.filter(child => child.tagName === 'A').length, 1,
  'the information link is the only direct action');
assert.equal(card.children[0].children.filter(child => child.tagName === 'A').length, 0,
  'no product links appear inside the copy');

const renderedHub = (state = 'ready', count = 3, productLink = false) => ({
  defaultView: { CrosstalkTurntables: { version: '0.1.1-rc2', status: () => ({ state }) } },
  querySelector: () => ({
    getAttribute: () => '0.1.1-rc2',
    querySelectorAll: () => Array.from({ length: count }, () => ({
      querySelector: selector => selector === 'a.xt-tt-source[href]' ? {} : productLink ? {} : null
    }))
  })
});
assert.equal(homeInfo.verifyRenderedHub(renderedHub()), true);
assert.equal(homeInfo.verifyRenderedHub(renderedHub('fallback')), false);
assert.equal(homeInfo.verifyRenderedHub(renderedHub('ready', 2)), false);
assert.equal(homeInfo.verifyRenderedHub(renderedHub('ready', 3, true)), false,
  'information-only release still has no product links');

function setup(path = '/', route = true, statusCode = 200, redirected = false) {
  const html = new Element('html'), article = new Element('div'), collection = new Element('div');
  collection.className = 'block collection'; article.appendChild(collection); html.appendChild(article);
  global.document = { readyState: 'complete', documentElement: html, head: new Element('head'),
    createElement: tag => new Element(tag), getElementById: () => null,
    querySelector: selector => selector === '#article.homepage' ? article : null };
  global.window = { location: { origin: 'https://www.crosstalkrecords.com', pathname: path },
    CrosstalkTurntables: { version: '0.1.1-rc2' },
    handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; } };
  global.MutationObserver = class { observe() {} };
  global.DOMParser = class { parseFromString() {
    return { querySelector: selector => selector === '#article.turntables' && route ? {} : null };
  } };
  let fetchCount = 0;
  global.fetch = async () => {
    fetchCount++;
    return { ok: statusCode === 200, url: redirected ?
      'https://www.crosstalkrecords.com/old-turntables' :
      'https://www.crosstalkrecords.com/turntables',
    headers: { get: () => 'text/html' }, text: async () => '<article></article>' };
  };
  return { article, collection, fetchCount: () => fetchCount };
}
async function tick() { await new Promise(resolve => setImmediate(resolve)); }
async function run() {
  const disabled = setup(); homeInfo.start(); await tick();
  assert.equal(disabled.article.children.length, 1);
  assert.equal(disabled.fetchCount(), 0, 'disabled candidate makes no request');

  const missing = setup('/', false); homeInfo.start({ enabled: true, proof }); await tick();
  assert.equal(missing.article.children.length, 1, 'old route without Article does not link');
  assert.equal(window.CrosstalkTurntablesHomeInfo.status().state, 'fallback');

  const redirected = setup('/', true, 200, true);
  homeInfo.start({ enabled: true, proof }); await tick();
  assert.equal(redirected.article.children.length, 1, 'redirected route does not link');

  const ready = setup(); homeInfo.start({ enabled: true, proof }); await tick();
  assert.equal(ready.article.children[0].id, 'xt-turntables-home-info');
  assert.equal(ready.article.children[1], ready.collection, 'native collection stays intact');
  assert.equal(window.CrosstalkTurntablesHomeInfo.status().state, 'ready');
  window.location.pathname = '/shipping'; window.handlers.popstate(); await tick();
  assert.equal(ready.article.children.length, 1, 'route exit cleans up card');
}
run().then(() => console.log('Turntables information home link checks passed')).catch(error => {
  console.error(error); process.exitCode = 1;
});
