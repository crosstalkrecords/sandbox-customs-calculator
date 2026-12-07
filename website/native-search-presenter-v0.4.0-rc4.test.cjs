const assert = require('node:assert/strict');
const presenter = require('./crosstalk-native-search-presenter-rc4.js');

class Node {
  constructor(tag, href = '') {
    this.tagName = tag.toUpperCase(); this.children = []; this.parentElement = null;
    this.dataset = {}; this.attributes = {}; this.href = href; this.className = '';
    this.handlers = {}; this.textContent = '';
    this.classList = {
      contains: name => this.className.split(' ').includes(name),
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
  requestSubmit(button) {
    assert.equal(button.type, 'submit');
    let prevented = false;
    this.handlers.submit?.({ preventDefault() { prevented = true; } });
    if (prevented) { this.lastSubmitted = null; return; }
    const params = new URLSearchParams();
    for (const node of this.querySelectorAll('*')) {
      if (node.tagName !== 'INPUT' || !node.name || node.disabled ||
          (node.type === 'checkbox' && !node.checked)) continue;
      params.append(node.name, node.value);
    }
    this.lastSubmitted = `${this.attributes.action}?${params.toString()}`;
  }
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
    if (selector === 'input[type="hidden"][name="term"]')
      return descendants.filter(node => node.tagName === 'INPUT' && node.name === 'term' && node.type === 'hidden');
    if (selector === 'form[action="/search"]')
      return descendants.filter(node => node.tagName === 'FORM' && node.attributes.action === '/search');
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
  stocked.checked = true; stocked.value = 'on';
  filterLabel.append(stocked); filters.append(filterLabel);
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
  createTextNode: value => { const node = new Node('#text'); node.textContent = value; return node; },
  getElementById: id => head.children.find(node => node.id === id) || null,
  querySelector: selector => selector === '#searchResults' ? activeNative : null,
};
global.location = { pathname: '/search', search: '?term=D%27Angelo', origin: 'https://www.crosstalkrecords.com' };
assert.equal(presenter.hasMissingArt('/media/MissingItem_1080x1080.png'), true);
assert.equal(presenter.hasMissingArt('/covers/real.jpg'), false);
assert.equal(presenter.apply(), true);
assert.equal(native.children[0], heading, 'Native heading remains in place');
const visible = native.children[1];
assert.equal(visible.tagName, 'FORM');
assert.equal(native.children[2], form, 'React-owned native form stays in DOM');
assert.equal(native.children[3], content);
assert.match(form.className, /xt-native-search-hidden/, 'Native form is hidden only while replacement is valid');
assert.equal(visible.attributes.action, '/search');
assert.equal(visible.attributes.method, 'get');
assert.equal(visible.children[0].textContent, 'Search all records');
const query = visible.children[1];
assert.equal(query.type, 'search');
assert.equal(query.name, 'term');
assert.equal(query.value, "D'Angelo", 'Visible query preserves apostrophe');
assert.equal(query.required, true);
const button = visible.children[2];
assert.equal(button.type, 'submit');
assert.equal(button.textContent, 'Search');
const stockFilter = visible.children[3].children[0];
assert.equal(stockFilter.type, 'checkbox');
assert.equal(stockFilter.name, 'stocked');
assert.equal(stockFilter.checked, false, 'URL without stocked wins over stale native state');
assert.equal(stockFilter.value, 'on');
assert.equal(visible.children[3].children[1].textContent, 'Hide out of stock items');
assert.equal(content.children[0].className, 'xt-native-search-view');
assert.equal(content.children[1], row, 'Native cards stay in place');
assert.equal(row.children.length, 2);
assert.equal(row.children[0].children[0].href, '/release/123/record-one');
assert.equal(row.children[0].children[0].className.includes('xt-coverless'), true,
  'Native placeholder becomes a neutral artwork tile');
assert.equal(term.type, 'hidden', 'React-owned term stays hidden and untouched');
assert.equal(term.value, 'Madvillain');
assert.equal(form.attributes.action, '/search');
assert.equal(form.querySelectorAll('input[name="term"]').length, 1);
assert.equal(stocked.checked, true, 'Native stock preference is untouched');
query.value = "D'Angelo & Friends";
visible.requestSubmit(button);
assert.equal(visible.lastSubmitted, '/search?term=D%27Angelo+%26+Friends');
assert.equal(term.value, 'Madvillain', 'Sibling submit does not change React control');
assert.equal(stocked.checked, true);
assert.equal(presenter.apply(), false, 'Rerender observer cannot duplicate controls');
assert.equal(form.children.length, 2, 'Native form still has only its original controls');
assert.equal(native.children.filter(child => child.className.includes('xt-visible-search-form')).length, 1);
assert.equal(query.value, "D'Angelo & Friends", 'React rerender does not reset unsent query');
term.value = 'React restored original hidden value';
assert.equal(presenter.apply(), false);
assert.equal(query.value, "D'Angelo & Friends", 'React changing hidden field cannot overwrite query');
stockFilter.checked = false; stockFilter.handlers.change();
assert.equal(visible.lastSubmitted, '/search?term=D%27Angelo+%26+Friends',
  'Unchecking stock keeps typed query and omits stocked parameter');
stockFilter.checked = true; stockFilter.handlers.change();
assert.equal(visible.lastSubmitted, '/search?term=D%27Angelo+%26+Friends&stocked=on',
  'Checking stock carries typed query and exact CG checkbox value');
assert.equal(stocked.checked, true, 'The native checkbox is never changed');
query.value = '  '; visible.requestSubmit(button);
assert.equal(visible.lastSubmitted, null, 'Empty term cannot submit');
query.value = "D'Angelo & Friends";
form.classList.remove('xt-native-search-hidden');
assert.equal(presenter.apply(), false);
assert.match(form.className, /xt-native-search-hidden/,
  'React removing the visibility class cannot expose duplicate controls');
stockFilter.checked = false;
global.location.search = '?term=D%27Angelo&stocked=on';
assert.equal(presenter.apply(), false);
assert.equal(query.value, "D'Angelo");
assert.equal(stockFilter.checked, true, 'Same-term Back/Forward syncs stock preference');
stocked.checked = false;
global.location.search = '?term=D%27Angelo';
assert.equal(presenter.apply(), false);
assert.equal(stockFilter.checked, false, 'Same-term navigation can unset stock preference');
stocked.checked = true;
query.value = "D'Angelo & Friends";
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
failedImage.attributes.src = '/covers/recovered.jpg';
failedImage.complete = true; failedImage.naturalWidth = 120;
failedImage.handlers.load();
assert.doesNotMatch(replacementLink.className, /xt-coverless/,
  'A subsequently loaded real cover replaces the neutral treatment');
row.append(new Node('nav'));
assert.equal(presenter.apply(), true, 'Ambiguous result row retains only the native search form');
assert.equal(content.children.length, 1, 'Toolbar removed on ambiguous rerender');
assert.doesNotMatch(row.className, /xt-native-search-cards/);
assert.equal(native.children.filter(child => child.className.includes('xt-visible-search-form')).length, 1);
assert.equal(native.children[1].children[1].value, "D'Angelo & Friends",
  'Draft query survives a result-row replacement');
assert.equal(term.type, 'hidden');
assert.equal(stocked.checked, true);
global.location.pathname = '/shipping';
assert.equal(presenter.apply(), false, 'Unrelated routes never mount search styling');
assert.equal(term.type, 'hidden');
assert.equal(native.children.length, 3, 'Leaving route removes injected form only');
assert.doesNotMatch(form.className, /xt-native-search-hidden/, 'Native form becomes visible again');
assert.equal(form.children.length, 2, 'Native form children never changed');

const empty = fixture({ empty: true });
activeNative = empty.native; global.location.pathname = '/search';
assert.equal(presenter.apply(), true, 'Zero results retain the visible search form');
assert.equal(empty.term.type, 'hidden');
assert.equal(empty.native.children[1].children[1].type, 'search');
assert.equal(empty.content.children.length, 1, 'No view toolbar without cards');
empty.native.children[1].children[1].value = 'a fresh query';
const fresh = fixture();
for (const card of fresh.row.children) empty.row.append(card);
assert.equal(presenter.apply(), true, 'Later native result hydration adds the view controls');
assert.equal(empty.content.children.length, 2);
assert.equal(empty.native.children[1].children[1].value, 'a fresh query');

// If React replaces the native form, the guarded presentation reattaches to
// the new form and restores the previously hidden one before discarding it.
const newer = fixture();
const priorForm = empty.form;
empty.native.insertBefore(newer.form, priorForm);
priorForm.remove();
assert.equal(presenter.apply(), true, 'Native form replacement reconciles once');
assert.doesNotMatch(priorForm.className, /xt-native-search-hidden/);
assert.equal(newer.term.type, 'hidden');
assert.equal(empty.native.children.filter(child => child.className.includes('xt-visible-search-form')).length, 1);

const mismatch = fixture({ duplicateTerm: true });
activeNative = mismatch.native;
assert.equal(presenter.apply(), false, 'Unknown form shape is left entirely native');
assert.equal(mismatch.term.type, 'hidden');
assert.equal(mismatch.form.children.length, 3);
assert.doesNotMatch(mismatch.form.className, /xt-native-search-hidden/);
// BFCache can preserve the unsent visible controls after returning to the
// identical preview URL. Ordinary DOM rerenders preserve drafts; pageshow and
// popstate must instead restore the URL's term and stocked state.
const back = fixture();
back.stocked.checked = false;
activeNative = back.native;
global.location.search = '?theme=inactive-preview&term=Madvillain';
global.document.body = new Node('body');
const handlers = {};
global.window = { addEventListener: (name, fn) => { handlers[name] = fn; } };
global.MutationObserver = class { observe() {} };
presenter.start();
const backVisible = back.native.children[1];
const backQuery = backVisible.children[1];
const backStock = backVisible.children[3].children[0];
assert.equal(backQuery.value, 'Madvillain');
assert.equal(backStock.checked, false);
backQuery.value = "D'Angelo"; backStock.checked = true;
assert.equal(presenter.apply(), false);
assert.equal(backQuery.value, "D'Angelo", 'Ordinary rerender preserves an unsent term');
assert.equal(backStock.checked, true, 'Ordinary rerender preserves pending stock choice');
backVisible.requestSubmit(backVisible.children[2]);
assert.equal(backVisible.lastSubmitted, '/search?term=D%27Angelo&stocked=on');
handlers.pageshow({ persisted: true });
assert.equal(backQuery.value, 'Madvillain', 'BFCache Back restores URL search term');
assert.equal(backStock.checked, false, 'BFCache Back restores URL stock state');
backQuery.value = 'unsent'; backStock.checked = true;
handlers.popstate({});
assert.equal(backQuery.value, 'Madvillain');
assert.equal(backStock.checked, false);
delete global.window; delete global.MutationObserver;
delete global.location; delete global.document;
console.log('Native search RC4: sibling GET form, BFCache Back, React rerender, empty/results, cover and layout tests passed.');
