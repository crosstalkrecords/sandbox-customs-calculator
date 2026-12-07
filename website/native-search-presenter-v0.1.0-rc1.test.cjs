const assert = require('node:assert/strict');
const presenter = require('./native-search-presenter-v0.1.0-rc1.js');

class Node {
  constructor(tag, href = '') {
    this.tagName = tag.toUpperCase(); this.children = []; this.parentElement = null;
    this.dataset = {}; this.attributes = {}; this.href = href; this.className = '';
    this.handlers = {}; this.textContent = '';
    this.classList = {
      add: name => { this.className = [...new Set([...this.className.split(' ').filter(Boolean), name])].join(' '); },
      remove: (...names) => { this.className = this.className.split(' ').filter(name => name && !names.includes(name)).join(' '); },
      toggle: (name, enabled) => {
        const names = new Set(this.className.split(' ').filter(Boolean));
        if (enabled) names.add(name); else names.delete(name);
        this.className = [...names].join(' ');
      },
    };
  }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  before(other) {
    assert(this.parentElement); other.parentElement = this.parentElement;
    this.parentElement.children.splice(this.parentElement.children.indexOf(this), 0, other);
  }
  remove() {
    if (!this.parentElement) return;
    this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1);
    this.parentElement = null;
  }
  getAttribute(name) { return name === 'href' ? this.href : this.attributes[name]; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  matches(selector) {
    if (selector === 'a[href]') return this.tagName === 'A' && Boolean(this.href);
    if (selector === 'div[data-testid="item-tile"]')
      return this.tagName === 'DIV' && this.attributes['data-testid'] === 'item-tile';
    return false;
  }
  querySelector(selector) {
    if (selector === ':scope > .content > .entries') {
      return this.children.find(node => node.className.split(' ').includes('content'))?.children
        .find(node => node.className.split(' ').includes('entries')) || null;
    }
    if (selector === 'a.artwork[href]')
      return this.querySelectorAll('a[href]').find(node => node.className === 'artwork') || null;
    return null;
  }
  querySelectorAll(selector) {
    const descendants = this.children.flatMap(child => [child, ...child.querySelectorAll('*')]);
    if (selector === '*') return descendants;
    if (selector === 'button') return descendants.filter(node => node.tagName === 'BUTTON');
    if (selector === 'a[href]') return descendants.filter(node => node.matches('a[href]'));
    return [];
  }
}
function fixture({ mixed = false, external = false } = {}) {
  const native = new Node('section'); native.id = 'searchResults';
  const heading = new Node('h1'); native.append(heading);
  const content = new Node('div'); content.className = 'content'; native.append(content);
  const row = new Node('div'); row.className = 'entries'; content.append(row);
  for (const [i, href] of [
    '/release/123/record-one', external ? 'https://bad.example/release/124/record-two' : '/product/124/turntable',
  ].entries()) {
    const card = new Node('div'); card.attributes['data-testid'] = 'item-tile';
    const link = new Node('a', href); link.className = 'artwork';
    card.append(link); row.append(card);
  }
  if (mixed) row.append(new Node('nav'));
  return { native, row, heading };
}

assert.equal(presenter.CONFIG.enabled, true);
for (const path of ['/release/123/album', '/product/124/turntable',
  'https://www.crosstalkrecords.com/release/123/d%27angelo-voodoo'])
  assert.ok(presenter.safeProductPath(path), path);
for (const path of ['//bad.example/release/123/album', '/release/123/foo%2Fbar',
  '/release/123/../../admin', '/release/123/foo?url=/admin',
  'https://bad.example/release/123/album', '/admin/123/foo'])
  assert.equal(presenter.safeProductPath(path), null, path);

assert.equal(presenter.findCardRow(fixture({ mixed: true }).native), null,
  'A native control in the row prevents layout takeover');
assert.equal(presenter.findCardRow(fixture({ external: true }).native), null,
  'A non-storefront link never becomes a product card');

const { native, row, heading } = fixture();
const head = new Node('head');
global.document = {
  head, createElement: tag => new Node(tag),
  getElementById: id => head.children.find(node => node.id === id) || null,
  querySelector: selector => selector === '#searchResults' ? native : null,
};
global.location = { pathname: '/search' };
assert.equal(presenter.apply(), true);
assert.equal(native.children[0], heading, 'Native heading remains in place');
const content = native.children[1];
assert.equal(content.children[0].className, 'xt-native-search-view');
assert.equal(content.children[1], row, 'Native cards stay in place');
assert.equal(row.children.length, 2);
assert.equal(row.children[0].children[0].href, '/release/123/record-one');
assert.equal(presenter.apply(), false, 'Rerender observer cannot duplicate controls');
const toolbar = content.children[0];
toolbar.handlers.click({ target: toolbar.children[1] });
assert.match(row.className, /is-list/);
assert.equal(toolbar.children[1].attributes['aria-pressed'], 'true');
assert.match(head.children[0].textContent, /max-width:560px/);
assert.match(head.children[0].textContent, /a\.artwork img \{display:block;max-width:100%!important;width:100%!important;height:auto!important\}/);
const replacement = new Node('div'); replacement.attributes['data-testid'] = 'item-tile';
const replacementLink = new Node('a', '/release/125/new-record');
replacementLink.className = 'artwork'; replacement.append(replacementLink);
row.children[0] = replacement; replacement.parentElement = row;
assert.equal(presenter.apply(), false, 'Same native row is reconciled without a second toolbar');
assert.match(replacement.className, /xt-native-search-card/);
row.append(new Node('nav'));
assert.equal(presenter.apply(), false, 'A newly mixed row falls back to untouched native layout');
assert.equal(content.children.length, 1, 'Toolbar removed on ambiguous rerender');
assert.doesNotMatch(row.className, /xt-native-search-cards/);
global.location.pathname = '/shipping';
assert.equal(presenter.apply(), false, 'Unrelated routes never mount search styling');
delete global.location; delete global.document;
console.log('Native search presenter: safe route, no-op, preserved links, view and mobile rules passed.');
