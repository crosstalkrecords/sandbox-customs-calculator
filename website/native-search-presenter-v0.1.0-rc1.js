/* Native Common Ground search presenter, staging only.
 * It does not query, filter, sort, hide or move search results. It adds an
 * optional view switch only after finding a safe, homogeneous native card row.
 * It only runs when a Common Ground theme explicitly loads this immutable file.
 */
((factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined' && api.CONFIG.enabled) {
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', api.start, { once: true });
    else api.start();
  }
})(() => {
  'use strict';
  const CONFIG = Object.freeze({ enabled: true });
  const STYLE_ID = 'xt-native-search-presenter-rc1-style';
  const ALLOWED_HOSTS = new Set(['crosstalkrecords.com', 'www.crosstalkrecords.com']);
  const PRODUCT_PATH = /^\/(?:release|product)\/\d+(?:\/[^/?#]+)?\/?$/;
  let observer, scheduled = false, mounted = null;

  function safeProductPath(value) {
    if (typeof value !== 'string' || !value || value.startsWith('//') ||
        /[\\\u0000-\u001f\u007f]/u.test(value)) return null;
    const raw = /^(?:https:\/\/(?:www\.)?crosstalkrecords\.com)?(\/[^?#]+)$/.exec(value);
    if (!raw || !PRODUCT_PATH.test(raw[1])) return null;
    const slug = raw[1].split('/')[3];
    if (slug) {
      let decoded;
      try { decoded = decodeURIComponent(slug); } catch { return null; }
      if (!decoded || decoded === '.' || decoded === '..' ||
          /[\/\\%?#<>"`\u0000-\u001f\u007f]/u.test(decoded)) return null;
    }
    try {
      const url = new URL(value, 'https://www.crosstalkrecords.com');
      return url.protocol === 'https:' && ALLOWED_HOSTS.has(url.hostname) &&
        !url.username && !url.password && !url.port && !url.search && !url.hash
        ? url.pathname : null;
    } catch { return null; }
  }

  function findCardRow(native) {
    if (!native || typeof native.querySelector !== 'function') return null;
    // Confirmed against the live CG /search route. Restrict the enhancement to
    // its result row; header, stocked checkbox and pagination stay native.
    const parent = native.querySelector(':scope > .content > .entries');
    if (!parent || parent.children.length < 1 || parent.children.length > 250) return null;
    const cards = [...parent.children];
    if (!cards.every(card => card.matches('div[data-testid="item-tile"]') &&
        card.querySelector('a.artwork[href]') &&
        safeProductPath(card.querySelector('a.artwork[href]').getAttribute('href')))) return null;
    return { parent, cards };
  }

  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style'); style.id = STYLE_ID;
    style.textContent = `
      #searchResults.xt-native-search-presenter {max-width:1280px;margin-inline:auto;padding-inline:clamp(16px,3vw,34px)}
      #searchResults.xt-native-search-presenter > .header h1 {font-family:Georgia,serif;font-size:clamp(32px,4vw,52px);line-height:1.1;color:#29213d}
      #searchResults.xt-native-search-presenter form[action="/search"] .filters {display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      #searchResults.xt-native-search-presenter form[action="/search"] .filters label {min-height:44px;display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid #d8d3dc;border-radius:8px;background:#faf9fa;color:#29213d}
      #searchResults .xt-native-search-view {display:flex;justify-content:flex-end;gap:6px;margin:14px 0}
      #searchResults .xt-native-search-view button {min-height:44px;padding:8px 14px;border:1px solid #aaa4b0;border-radius:8px;background:#fff;color:#29213d;font:600 14px/1.2 Arial,sans-serif;cursor:pointer}
      #searchResults .xt-native-search-view button[aria-pressed="true"] {background:#29213d;color:#fff;border-color:#29213d}
      #searchResults .xt-native-search-view button:focus-visible {outline:3px solid #9e6bcc;outline-offset:3px}
      #searchResults .xt-native-search-cards {display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:26px 16px!important}
      #searchResults .xt-native-search-cards > .xt-native-search-card {min-width:0!important;margin:0!important;width:auto!important;max-width:none!important}
      #searchResults .xt-native-search-cards.is-list {grid-template-columns:1fr!important;gap:0!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card {display:grid!important;grid-template-columns:86px minmax(0,1fr);column-gap:14px;align-items:start;border-bottom:1px solid #e3dfe6;padding:12px 0!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card > a.artwork {grid-column:1;grid-row:1 / span 6;width:86px!important;max-width:86px!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card > a.artwork img {display:block;max-width:100%!important;width:100%!important;height:auto!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card > :not(a.artwork) {grid-column:2;min-width:0}
      @media(max-width:1000px){#searchResults .xt-native-search-cards{grid-template-columns:repeat(4,minmax(0,1fr))!important}}
      @media(max-width:720px){#searchResults .xt-native-search-cards{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
      @media(max-width:560px){#searchResults.xt-native-search-presenter{padding-inline:16px}
        #searchResults .xt-native-search-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:20px 12px!important}}
      @media(prefers-reduced-motion:reduce){#searchResults .xt-native-search-cards *{scroll-behavior:auto!important;transition:none!important}}
    `;
    document.head.append(style);
  }

  function teardown() {
    if (!mounted) return;
    const { native, row, toolbar } = mounted;
    toolbar.remove();
    native.classList.remove('xt-native-search-presenter');
    row.classList.remove('xt-native-search-cards', 'is-list');
    for (const card of row.children) card.classList.remove('xt-native-search-card');
    delete native.dataset.xtNativeSearchPresenter;
    mounted = null;
  }
  function enhance(native) {
    if (!native) { teardown(); return false; }
    const row = findCardRow(native);
    if (!row) { if (mounted?.native === native) teardown(); return false; }
    if (mounted?.native === native && mounted.row === row.parent) {
      // CG may replace result cards inside the same row after pagination.
      for (const card of row.cards) card.classList.add('xt-native-search-card');
      return false;
    }
    teardown();
    installStyle();
    const toolbar = document.createElement('div');
    toolbar.className = 'xt-native-search-view';
    toolbar.setAttribute('role', 'group'); toolbar.setAttribute('aria-label', 'Search result view');
    for (const mode of ['Grid', 'List']) {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = mode;
      button.dataset.view = mode.toLowerCase();
      button.setAttribute('aria-pressed', String(mode === 'Grid'));
      toolbar.append(button);
    }
    toolbar.addEventListener('click', event => {
      const mode = event.target?.dataset?.view;
      if (mode !== 'grid' && mode !== 'list') return;
      row.parent.classList.toggle('is-list', mode === 'list');
      for (const button of toolbar.querySelectorAll('button'))
        button.setAttribute('aria-pressed', String(button.dataset.view === mode));
    });
    row.parent.before(toolbar);
    native.classList.add('xt-native-search-presenter');
    row.parent.classList.add('xt-native-search-cards');
    for (const card of row.cards) card.classList.add('xt-native-search-card');
    native.dataset.xtNativeSearchPresenter = 'rc1';
    mounted = { native, row: row.parent, toolbar };
    return true;
  }

  function apply() {
    if (location.pathname.replace(/\/+$/, '') !== '/search') {
      teardown(); return false;
    }
    const native = document.querySelector('#searchResults');
    return enhance(native);
  }
  function start() {
    if (!CONFIG.enabled || typeof document === 'undefined') return;
    apply();
    if (observer) return;
    observer = new MutationObserver(records => {
      if (location.pathname.replace(/\/+$/, '') !== '/search') return;
      const native = document.querySelector('#searchResults');
      if (!records.some(record => record.target === native || native?.contains(record.target) ||
        [...record.addedNodes].some(node => node === native || node.querySelector?.('#searchResults')))) return;
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; apply(); });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('pageshow', apply, { passive: true });
    window.addEventListener('popstate', apply, { passive: true });
  }
  return { CONFIG, safeProductPath, findCardRow, enhance, apply, start };
});
