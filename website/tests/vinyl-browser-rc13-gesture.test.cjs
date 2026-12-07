const assert = require('node:assert/strict');
const browser = require('../vinyl-browser-v0.2.2-rc13.js');

function element(kind = '') {
  const listeners = new Map(), classes = new Set(), attrs = new Map(), captures = new Set();
  return {
    nodeType: 1, kind, hidden: false, textContent: '', innerHTML: '',
    scrollWidth: 100, clientWidth: 100, parentElement: null,
    listeners, classList: {
      add(name) { classes.add(name); }, remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); }
    },
    addEventListener(name, callback) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(callback);
    },
    removeEventListener(name, callback) { listeners.get(name)?.delete(callback); },
    fire(name, event = {}) { for (const callback of [...(listeners.get(name) || [])]) callback(event); },
    closest(selector) {
      if (kind === 'link' && selector.includes('a,')) return this;
      if (kind === 'select' && selector.includes('select')) return this;
      if (kind === 'card' && selector.includes('.xt-card')) return this;
      if (kind === 'carousel' && selector.includes('carousel')) return this;
      return null;
    },
    contains(target) { return target === this || target?.parentElement === this; },
    setPointerCapture(id) { captures.add(id); },
    releasePointerCapture(id) { captures.delete(id); },
    hasPointerCapture(id) { return captures.has(id); },
    setAttribute(name, value) { attrs.set(name, value); },
    removeAttribute(name) { attrs.delete(name); },
    getAttribute(name) { return attrs.get(name) || null; },
    focus() {}, querySelectorAll() { return []; }
  };
}
function touch(x, y, identifier = 1) { return { clientX: x, clientY: y, identifier }; }
function touchEvent(target, touches, changedTouches = touches) {
  return { target, touches, changedTouches, cancelable: true, prevented: false,
    preventDefault() { this.prevented = true; } };
}
function fixture({ path = '/newsealed-vinyl', widthMobile = true } = {}) {
  const body = { style: { overflow: 'auto' } };
  const plain = element(), panel = element(), close = element(), fields = element();
  const grid = element(); grid.replaceChildren = () => {}; grid.insertAdjacentHTML = () => {};
  const fallback = element();
  const anchor = { href: 'https://www.crosstalkrecords.com/catalogue?stock=instock&condition=new' };
  fallback.querySelector = selector => selector === 'a[href]' ? anchor : null;
  fallback.replaceChildren = () => {};
  const selectors = new Map([
    ['[data-xt-grid]', grid], ['[data-xt-status]', element()],
    ['[data-xt-message]', element()], ['[data-xt-more]', element()],
    ['[data-xt-scrim]', element()], ['[data-xt-facets]', panel],
    ['[data-xt-grip]', element()],
    ['[data-xt-open]', element()], ['[data-xt-close]', close],
    ['[data-xt-facet-fields]', fields], ['[data-xt-clear]', element()],
    ['[data-xt-chips]', element()], ['[data-xt-filter-count]', element()],
    ['[data-xt-view="grid"]', element()], ['[data-xt-view="list"]', element()],
    ['.xt-layout', element()]
  ]);
  const app = element();
  app.querySelector = selector => selectors.get(selector) || null;
  const root = element(); root.isConnected = true;
  root.getAttribute = name => name === 'data-xt-category' ? 'sealed' : null;
  root.querySelector = selector => selector === '[data-xt-native-fallback]' ? fallback : null;
  root.appendChild = () => {};
  const doc = element();
  doc.body = body; doc.head = { appendChild() {} };
  doc.baseURI = 'https://www.crosstalkrecords.com/newsealed-vinyl';
  doc.getElementById = () => null;
  doc.createElement = tag => tag === 'div' ? app : element();
  const media = element(); media.matches = widthMobile;
  const win = element();
  win.location = { origin: 'https://www.crosstalkrecords.com', pathname: path };
  win.matchMedia = () => media;
  win.getComputedStyle = target => ({ overflowX: target.overflowX || 'visible' });
  global.window = win; global.document = doc;
  const facets = { data: { inventoryFiltersPagination: { filters: [
    { key: 'genres', type: 'string', options: [{ _id: 'Rock', matches: 10 }] }
  ] } } };
  const empty = { data: { inventoryItems: { items: [], pagination: { hasMore: false } } } };
  const instance = browser.mount(root, { transport: ({ query }) =>
    Promise.resolve(query.includes('inventoryFiltersPagination') ? facets : empty) });
  return { body, doc, win, media, root, panel, plain, close, app, selectors, instance,
    open: selectors.get('[data-xt-open]'), grip: selectors.get('[data-xt-grip]'),
    scrim: selectors.get('[data-xt-scrim]') };
}
async function settle() { await new Promise(resolve => setImmediate(resolve)); }
function swipe(f, start, move, end, target = f.plain, { cancel = false } = {}) {
  f.doc.fire('touchstart', touchEvent(target, [touch(...start)]));
  if (target === f.panel || target.parentElement === f.panel)
    f.panel.fire('touchstart', touchEvent(target, [touch(...start)]));
  const motion = touchEvent(target, [touch(...move)]);
  f.doc.fire('touchmove', motion);
  f.doc.fire(cancel ? 'touchcancel' : 'touchend',
    touchEvent(target, [], [touch(...end)]));
  return motion.prevented;
}
function isOpen(f) { return f.panel.classList.contains('xt-open'); }
function pointer(f, target, type, x, y, overrides = {}) {
  target.fire(type, { target, pointerType: 'touch', pointerId: 11,
    isPrimary: true, clientX: x, clientY: y, ...overrides });
}

async function run() {
  const f = fixture();
  await settle();
  assert.equal(f.panel.hidden, false);
  assert.equal(f.doc.listeners.get('touchstart').size, 1);
  assert.equal(swipe(f, [5, 100], [105, 100], [105, 100]), false); // OS Back edge
  assert.equal(swipe(f, [90, 100], [180, 100], [180, 100]), false);
  assert.equal(swipe(f, [35, 100], [35, 100], [35, 100]), false); // tap
  assert.equal(swipe(f, [35, 100], [42, 190], [42, 190]), false); // vertical scroll
  assert.equal(swipe(f, [35, 100], [115, 145], [115, 145]), false); // diagonal
  assert.equal(swipe(f, [35, 100], [80, 100], [90, 100]), true); // intent, but short
  assert.equal(isOpen(f), false);
  f.doc.fire('touchstart', touchEvent(f.plain, [touch(35, 100)]));
  const browserOwned = touchEvent(f.plain, [touch(120, 100)]);
  browserOwned.cancelable = false;
  f.doc.fire('touchmove', browserOwned);
  f.doc.fire('touchend', touchEvent(f.plain, [], [touch(120, 100)]));
  assert.equal(browserOwned.prevented, false);
  assert.equal(isOpen(f), false); // native browser took the gesture
  for (const kind of ['link', 'select', 'card', 'carousel']) {
    assert.equal(swipe(f, [35, 100], [135, 100], [135, 100], element(kind)), false);
    assert.equal(isOpen(f), false);
  }
  const scroller = element(); scroller.scrollWidth = 400; scroller.overflowX = 'auto';
  const nested = element(); nested.parentElement = scroller;
  assert.equal(swipe(f, [35, 100], [135, 100], [135, 100], nested), false);
  f.doc.fire('touchstart', touchEvent(f.plain, [touch(35, 100)]));
  f.doc.fire('touchmove', touchEvent(f.plain, [touch(95, 100), touch(96, 101, 2)]));
  f.doc.fire('touchend', touchEvent(f.plain, [], [touch(150, 100)]));
  assert.equal(isOpen(f), false); // multitouch cancels
  assert.equal(swipe(f, [35, 100], [105, 100], [120, 100], f.plain, { cancel: true }), true);
  assert.equal(isOpen(f), false); // touchcancel does not commit

  assert.equal(swipe(f, [35, 100], [120, 103], [124, 103]), true);
  assert.equal(isOpen(f), true);
  assert.equal(f.body.style.overflow, 'hidden');
  assert.equal(f.open.getAttribute('aria-expanded'), 'true');
  assert.equal(swipe(f, [240, 200], [235, 300], [235, 300], f.panel), false);
  assert.equal(isOpen(f), true); // panel can scroll vertically
  const select = element('select'); select.parentElement = f.panel;
  assert.equal(swipe(f, [240, 200], [125, 200], [125, 200], select), false);
  assert.equal(isOpen(f), true); // form selection remains usable
  assert.equal(swipe(f, [240, 200], [150, 203], [145, 203], f.panel), true);
  assert.equal(isOpen(f), false);
  assert.equal(f.body.style.overflow, 'auto');
  assert.equal(f.open.getAttribute('aria-expanded'), 'false');

  f.open.fire('click');
  assert.equal(isOpen(f), true); // tap button remains
  f.scrim.fire('click');
  assert.equal(isOpen(f), false);
  f.open.fire('click');
  f.app.fire('keydown', { key: 'Escape' });
  assert.equal(isOpen(f), false);
  f.open.fire('click');
  f.panel.classList.remove('xt-open'); // an outside theme script alters the class
  f.close.fire('click');
  assert.equal(f.body.style.overflow, 'auto');
  assert.equal(f.scrim.classList.contains('xt-open'), false);
  assert.equal(f.open.getAttribute('aria-expanded'), 'false');
  f.open.fire('click');
  f.panel.classList.remove('xt-open');
  await new Promise(resolve => setTimeout(resolve, 350));
  assert.equal(f.body.style.overflow, 'auto'); // timer also repairs it unattended
  assert.equal(f.scrim.classList.contains('xt-open'), false);
  f.open.fire('click');
  f.instance.detachGestures();
  assert.equal(isOpen(f), false);
  assert.equal(f.body.style.overflow, 'auto');
  assert.equal(f.doc.listeners.get('touchstart').size, 0);
  f.instance.attachGestures();
  assert.equal(f.doc.listeners.get('touchstart').size, 1);

  f.open.fire('click');
  assert.equal(f.body.style.overflow, 'hidden');
  f.media.matches = false; f.media.fire('change'); // rotate to desktop width
  assert.equal(isOpen(f), false);
  assert.equal(f.body.style.overflow, 'auto');
  f.media.matches = true; f.win.fire('resize');
  f.open.fire('click');
  assert.equal(isOpen(f), true);
  f.win.location.pathname = '/release/101/record';
  f.win.fire('popstate'); // connected root is kept by the SPA
  assert.equal(isOpen(f), false);
  assert.equal(f.body.style.overflow, 'auto');
  f.win.location.pathname = '/newsealed-vinyl';
  f.win.fire('popstate');
  assert.equal(swipe(f, [35, 100], [120, 100], [120, 100]), true);
  assert.equal(isOpen(f), true); // restored category still works
  f.win.fire('pagehide');
  assert.equal(isOpen(f), false);
  assert.equal(f.body.style.overflow, 'auto');
  f.open.fire('click');
  assert.equal(isOpen(f), true);
  f.win.location.pathname = '/release/102/record';
  f.instance.syncVisibility(); // mutation observer after pushState
  assert.equal(isOpen(f), false);
  assert.equal(f.body.style.overflow, 'auto');
  f.win.location.pathname = '/newsealed-vinyl';
  f.open.fire('click');
  assert.equal(isOpen(f), true);
  f.win.location.pathname = '/release/103/record'; // pushState, no event or mutation
  await new Promise(resolve => setTimeout(resolve, 350));
  assert.equal(isOpen(f), false); // short-lived guard releases body lock
  assert.equal(f.body.style.overflow, 'auto');
  f.win.location.pathname = '/shipping';
  assert.equal(swipe(f, [35, 100], [120, 100], [120, 100]), false);
  assert.equal(isOpen(f), false);
  f.win.location.pathname = '/newsealed-vinyl';
  f.root.isConnected = false;
  assert.equal(swipe(f, [35, 100], [120, 100], [120, 100]), false);
  assert.equal(isOpen(f), false);
  f.root.isConnected = true;
  f.media.matches = false;
  assert.equal(swipe(f, [35, 100], [120, 100], [120, 100]), false);

  const p = fixture(); // separate mobile instance for the on-button drag
  await settle();
  assert.match(p.app.innerHTML, /data-xt-grip[^>]*aria-label="Open record filters"/);
  assert.equal(p.grip.hidden, false); // only appears after real facets load
  pointer(p, p.grip, 'pointerdown', 38, 300);
  pointer(p, p.grip, 'pointermove', 120, 302);
  pointer(p, p.grip, 'pointerup', 122, 302);
  assert.equal(isOpen(p), true); // visible inset handle works away from OS Back
  assert.equal(p.grip.hidden, true);
  p.close.fire('click');
  assert.equal(p.grip.hidden, false);
  pointer(p, p.grip, 'pointerdown', 38, 300);
  pointer(p, p.grip, 'pointermove', 44, 390);
  pointer(p, p.grip, 'pointerup', 44, 390);
  assert.equal(isOpen(p), false); // vertical scroll never opens
  await new Promise(resolve => setTimeout(resolve, 470)); // synthetic click guard expires
  p.grip.fire('click', { detail: 1 });
  assert.equal(isOpen(p), true); // tap remains available
  p.close.fire('click');
  assert.match(p.app.innerHTML, /data-xt-open[^>]*aria-label="Filters"[^>]*>Filters<span class="xt-filter-count" data-xt-filter-count hidden><\/span><span class="xt-drag-cue" aria-hidden="true">→<\/span>/);
  pointer(p, p.open, 'pointerdown', 120, 300);
  pointer(p, p.open, 'pointerup', 120, 300);
  p.open.fire('click', { detail: 1 });
  assert.equal(isOpen(p), true); // normal tap still opens
  p.close.fire('click');
  pointer(p, p.open, 'pointerdown', 120, 300);
  pointer(p, p.open, 'pointermove', 155, 302);
  pointer(p, p.open, 'pointerup', 158, 302);
  let clickPrevented = false;
  p.open.fire('click', { detail: 1, preventDefault() { clickPrevented = true; } });
  assert.equal(clickPrevented, true);
  assert.equal(isOpen(p), false); // short drag does not become click
  p.open.fire('click', { detail: 0 });
  assert.equal(isOpen(p), true); // keyboard activation remains available
  p.close.fire('click');
  pointer(p, p.open, 'pointerdown', 120, 300);
  pointer(p, p.open, 'pointermove', 215, 303);
  pointer(p, p.open, 'pointerup', 220, 303);
  assert.equal(isOpen(p), true); // drag on visible control, away from Back edge
  assert.equal(p.body.style.overflow, 'hidden');
  pointer(p, p.panel, 'pointerdown', 260, 300);
  pointer(p, p.panel, 'pointermove', 250, 385);
  pointer(p, p.panel, 'pointerup', 250, 385);
  assert.equal(isOpen(p), true); // vertical panel scrolling
  const selectInPanel = element('select'); selectInPanel.parentElement = p.panel;
  pointer(p, p.panel, 'pointerdown', 260, 300, { target: selectInPanel });
  pointer(p, p.panel, 'pointermove', 160, 300, { target: selectInPanel });
  pointer(p, p.panel, 'pointerup', 160, 300, { target: selectInPanel });
  assert.equal(isOpen(p), true);
  pointer(p, p.panel, 'pointerdown', 260, 300);
  pointer(p, p.panel, 'pointermove', 165, 303);
  pointer(p, p.panel, 'pointerup', 160, 303);
  assert.equal(isOpen(p), false); // left swipe closes
  assert.equal(p.body.style.overflow, 'auto');
  pointer(p, p.open, 'pointerdown', 120, 300);
  pointer(p, p.open, 'pointermove', 215, 302);
  pointer(p, p.open, 'pointercancel', 215, 302);
  pointer(p, p.open, 'pointerup', 220, 302);
  assert.equal(isOpen(p), false); // canceled gesture does nothing
  pointer(p, p.open, 'pointerdown', 120, 300, { pointerType: 'mouse' });
  pointer(p, p.open, 'pointermove', 215, 300, { pointerType: 'mouse' });
  pointer(p, p.open, 'pointerup', 220, 300, { pointerType: 'mouse' });
  assert.equal(isOpen(p), false); // mouse drag is not a touch swipe
  pointer(p, p.open, 'pointerdown', 120, 300);
  pointer(p, p.open, 'pointermove', 215, 300);
  pointer(p, p.open, 'pointerdown', 150, 300, { pointerId: 12, isPrimary: false });
  pointer(p, p.open, 'pointerup', 220, 300);
  assert.equal(isOpen(p), false); // multitouch cancels
  p.win.location.pathname = '/release/123/record';
  p.instance.syncVisibility();
  assert.equal(p.grip.hidden, true); // no floating control on other routes
  pointer(p, p.open, 'pointerdown', 120, 300);
  pointer(p, p.open, 'pointermove', 215, 300);
  pointer(p, p.open, 'pointerup', 220, 300);
  assert.equal(isOpen(p), false); // wrong route cannot open
  p.instance.detachGestures();
  delete global.window; delete global.document;
  console.log('Vinyl browser RC13: inset grip, edge swipe, scroll, controls, cancellation, focus and cleanup passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
