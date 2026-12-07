const assert = require('node:assert/strict');
const presenter = require('./native-search-presenter-v0.2.0-rc2.js');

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
  insertBefore(child, reference) {
    assert.equal(reference.parentElement, this);
    child.parentElement = this;
    this.children.splice(this.children.indexOf(reference), 0, child);
  }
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
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  contains(other) { return this === other || this.children.some(child => child.contains(other)); }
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
      return this.querySelectorAll('a[href]').find(node => node.className.split(' ').includes('artwork')) || null;
    if (selector === 'form[action="/search"]')
      return this.querySelectorAll('*').find(node => node.tagName === 'FORM' && node.attributes.action === '/search') || null;
    if (selector === '.filters')
      return this.querySelectorAll('*').find(node => node.className.split(' ').includes('filters')) || null;
    if (selector === 'img')
      return this.querySelectorAll('*').find(node => node.tagName === 'IMG') || null;
    return null;
  }
  querySelectorAll(selector) {
    const descendants = this.children.flatMap(child => [child, ...child.querySelectorAll('*')]);
    if (selector === '*') return descendants;
    if (selector === 'button') return descendants.filter(node => node.tagName === 'BUTTON');
    if (selector === 'a[href]') return descendants.filter(node => node.matches('a[href]'));
    if (selector === 'input[name="term"]')
      return descendants.filter(node => node.tagName === 'INPUT' && node.name === 'term');
    if (selector === 'input[type="checkbox"][name="stocked"]')
      return descendants.filter(node => node.tagName === 'INPUT' && node.name === 'stocked' && node.type === 'checkbox');
    return [];
  }
}
function fixture({ mixed = false, external = false, empty = false, duplicateTerm = false } = {}) {
  const native = new Node('section'); native.id = 'searchResults';
  const heading = new Node('h1'); native.append(heading);
  const form = new Node('form'); form.attributes.action = '/search'; native.append(form);
  const term = new Node('input'); term.name = 'term'; term.type = 'hidden';
  term.value = 'Madvillain'; term.maxLength = -1; term.required = false; term.id = '';
  form.append(term);
  if (duplicateTerm) {
    const extra = new Node('input'); extra.name = 'term'; extra.type = 'hidden';
    form.append(extra);
  }
  const filters = new Node('div'); filters.className = 'filters';
  const filterLabel = new Node('label');
  const stocked = new Node('input'); stocked.type = 'checkbox'; stocked.name = 'stocked';
  stocked.checked = true; filterLabel.append(stocked); filters.append(filterLabel);
  form.append(filters);
  const content = new Node('div'); content.className = 'content'; native.append(content);
  const row = new Node('div'); row.className = 'entries'; content.append(row);
  for (const [i, href] of (empty ? [] : [
    '/release/123/record-one', external ? 'https://bad.example/release/124/record-two' : '/product/124/turntable',
  ]).entries()) {
    const card = new Node('div'); card.attributes['data-testid'] = 'item-tile';
    const link = new Node('a', href); link.className = 'artwork';
    const img = new Node('img'); img.attributes.src = i === 0 ? '/media/MissingItem_1080x1080.png' : '/covers/real.jpg';
    img.complete = i === 0; img.naturalWidth = i === 0 ? 0 : 100;
    link.append(img);
    card.append(link); row.append(card);
  }
  if (mixed) row.append(new Node('nav'));
  return { native, row, heading, form, term, stocked, filters, content };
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

assert.equal(presenter.findSearchForm(fixture({ duplicateTerm: true }).native), null,
  'Duplicate term fields disqualify the form');
const { native, row, heading, form, term, stocked, content } = fixture();
const head = new Node('head');
let activeNative = native;
global.document = {
  head, createElement: tag => new Node(tag),
  getElementById: id => head.children.find(node => node.id === id) || null,
  querySelector: selector => selector === '#searchResults' ? activeNative : null,
};
global.location = { pathname: '/search', search: '?term=D%27Angelo', origin: 'https://www.crosstalkrecords.com' };
assert.equal(presenter.hasMissingArt('/media/MissingItem_1080x1080.png'), true);
assert.equal(presenter.hasMissingArt('/covers/real.jpg'), false);
assert.equal(presenter.apply(), true);
assert.equal(native.children[0], heading, 'Native heading remains in place');
assert.equal(content.children[0].className, 'xt-native-search-view');
assert.equal(content.children[1], row, 'Native cards stay in place');
assert.equal(row.children.length, 2);
assert.equal(row.children[0].children[0].href, '/release/123/record-one');
assert.equal(row.children[0].children[0].className.includes('xt-coverless'), true,
  'Native placeholder becomes a neutral artwork tile');
assert.equal(term.type, 'search');
assert.equal(term.value, "D'Angelo", 'Visible native query preserves apostrophe');
assert.equal(form.attributes.action, '/search', 'Native GET route remains intact');
assert.equal(form.querySelectorAll('input[name="term"]').length, 1);
assert.equal(stocked.checked, true, 'Native stock preference is untouched');
assert.equal(form.children[0].textContent, 'Search all records');
assert.equal(form.children[2].type, 'submit');
assert.equal(form.children[2].textContent, 'Search');
term.value = "D'Angelo & Friends";
assert.equal(form.querySelectorAll('input[name="term"]')[0].value, "D'Angelo & Friends",
  'Typing changes the only submitted term field');
assert.equal(presenter.apply(), false, 'Rerender observer cannot duplicate controls');
assert.equal(form.children.length, 4, 'No duplicated label or submit button');
term.type = 'hidden';
assert.equal(presenter.apply(), true, 'React resetting the term type restores the enhancement once');
assert.equal(term.type, 'search');
assert.equal(term.value, "D'Angelo & Friends", 'Typing survives a same-route React type reset');
assert.equal(form.children.length, 4);
const toolbar = content.children[0];
toolbar.handlers.click({ target: toolbar.children[1] });
assert.match(row.className, /is-list/);
assert.equal(toolbar.children[1].attributes['aria-pressed'], 'true');
assert.match(head.children[0].textContent, /max-width:560px/);
assert.match(head.children[0].textContent, /a\.artwork img \{display:block;max-width:100%!important;width:100%!important;height:auto!important\}/);
assert.match(head.children[0].textContent, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
assert.match(head.children[0].textContent, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(head.children[0].textContent, /grid-template-columns:96px minmax\(0,1fr\)/);
const replacement = new Node('div'); replacement.attributes['data-testid'] = 'item-tile';
const replacementLink = new Node('a', '/release/125/new-record');
replacementLink.className = 'artwork';
const failedImage = new Node('img'); failedImage.attributes.src = '/covers/failed.jpg';
failedImage.complete = true; failedImage.naturalWidth = 0;
replacementLink.append(failedImage); replacement.append(replacementLink);
row.children[0] = replacement; replacement.parentElement = row;
assert.equal(presenter.apply(), false, 'Same native row is reconciled without a second toolbar');
assert.match(replacement.className, /xt-native-search-card/);
assert.match(replacementLink.className, /xt-coverless/, 'Already failed image gets neutral treatment');
row.append(new Node('nav'));
assert.equal(presenter.apply(), true, 'Ambiguous result row retains only the native search form');
assert.equal(content.children.length, 1, 'Toolbar removed on ambiguous rerender');
assert.doesNotMatch(row.className, /xt-native-search-cards/);
assert.equal(term.type, 'search');
assert.equal(stocked.checked, true);
global.location.pathname = '/shipping';
assert.equal(presenter.apply(), false, 'Unrelated routes never mount search styling');
assert.equal(term.type, 'hidden', 'Leaving route restores the original field type');
assert.equal(form.children.length, 2, 'Leaving route removes only injected controls');

const empty = fixture({ empty: true });
activeNative = empty.native; global.location.pathname = '/search';
assert.equal(presenter.apply(), true, 'Zero results retain the visible search form');
assert.equal(empty.term.type, 'search');
assert.equal(empty.content.children.length, 1, 'No view toolbar without cards');
const fresh = fixture();
for (const card of fresh.row.children) empty.row.append(card);
assert.equal(presenter.apply(), true, 'Later native result hydration adds the view controls');
assert.equal(empty.content.children.length, 2);

const mismatch = fixture({ duplicateTerm: true });
activeNative = mismatch.native;
assert.equal(presenter.apply(), false, 'Unknown form shape is left entirely native');
assert.equal(mismatch.term.type, 'hidden');
assert.equal(mismatch.form.children.length, 3);
delete global.location; delete global.document;
console.log('Native search RC2: form, stock, apostrophe, empty/results rerender, cover and layout tests passed.');
