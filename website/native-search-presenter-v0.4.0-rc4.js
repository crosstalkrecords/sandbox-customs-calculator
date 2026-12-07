/* Native Common Ground search presenter, staging only.
 * It preserves the native GET form, stock checkbox, results and product links.
 * A separate labelled GET form submits the search term and stock preference.
 * React's managed hidden term and native stock checkbox remain untouched in
 * the DOM. Ambiguity leaves Common Ground's form visible and working.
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
  const STYLE_ID = 'xt-native-search-presenter-rc4-style';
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

  function findSearchForm(native) {
    const forms = [...(native?.querySelectorAll?.('form[action="/search"]') || [])];
    const nativeForms = forms.filter(form =>
      form.querySelectorAll('input[type="hidden"][name="term"]').length === 1);
    if (nativeForms.length !== 1) return null;
    const form = nativeForms[0];
    if (!['', 'get'].includes(String(form.getAttribute('method') || '').toLowerCase())) return null;
    const terms = [...form.querySelectorAll('input[name="term"]')];
    const stocked = [...form.querySelectorAll('input[type="checkbox"][name="stocked"]')];
    const filters = form.querySelector('.filters');
    if (terms.length !== 1 || stocked.length !== 1 || !filters ||
        terms[0].parentElement !== form || filters.parentElement !== form ||
        terms[0].type !== 'hidden') return null;
    return { form, term: terms[0], stocked: stocked[0], filters };
  }

  function hasMissingArt(src) {
    if (typeof src !== 'string' || !src) return false;
    try { return /\/MissingItem_[^/]*\.(?:jpe?g|png|webp)$/i.test(new URL(src, location.origin).pathname); }
    catch { return false; }
  }

  function routeState(stockValue) {
    const search = location.search || '';
    const params = new URLSearchParams(search);
    return { search, term: params.get('term') || '',
      stocked: params.getAll('stocked').includes(stockValue) };
  }

  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style'); style.id = STYLE_ID;
    style.textContent = `
      #searchResults.xt-native-search-presenter {max-width:1100px;margin-inline:auto;padding-inline:clamp(16px,3vw,34px)}
      #searchResults.xt-native-search-presenter > .header h1 {font-family:Georgia,serif;font-size:clamp(32px,4vw,52px);line-height:1.1;color:#29213d}
      #searchResults form.xt-visible-search-form {display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:8px;max-width:1100px;margin-bottom:12px}
      #searchResults .xt-search-term-label {grid-column:1/-1;font:700 14px/1.3 Arial,sans-serif;color:#29213d}
      #searchResults input.xt-search-term-input {grid-column:1;grid-row:2;display:block!important;width:100%;min-width:0;height:44px;padding:9px 12px;border:1px solid #a9a1b1;border-radius:8px;background:#fff;color:#29213d;font:16px/1.3 Arial,sans-serif}
      #searchResults button.xt-search-term-submit {grid-column:2;grid-row:2;min-height:44px;padding:8px 18px;border:0;border-radius:8px;background:#29213d;color:#fff;font:700 14px/1.2 Arial,sans-serif;cursor:pointer}
      #searchResults form.xt-native-search-hidden {display:none!important}
      #searchResults .xt-search-stock-label {grid-column:1/-1;grid-row:3;min-height:44px;display:inline-flex;align-items:center;justify-self:start;gap:9px;padding:8px 12px;border:1px solid #d8d3dc;border-radius:8px;background:#faf9fa;color:#29213d;font:14px/1.3 Arial,sans-serif;cursor:pointer}
      #searchResults .xt-search-stock-input {width:18px;height:18px;margin:0;accent-color:#29213d}
      #searchResults .xt-search-term-input:focus-visible,#searchResults .xt-search-term-submit:focus-visible,#searchResults .xt-search-stock-input:focus-visible {outline:3px solid #9e6bcc;outline-offset:3px}
      #searchResults .xt-native-search-view {display:flex;justify-content:flex-end;gap:6px;margin:14px 0}
      #searchResults .xt-native-search-view button {min-height:44px;padding:8px 14px;border:1px solid #aaa4b0;border-radius:8px;background:#fff;color:#29213d;font:600 14px/1.2 Arial,sans-serif;cursor:pointer}
      #searchResults .xt-native-search-view button[aria-pressed="true"] {background:#29213d;color:#fff;border-color:#29213d}
      #searchResults .xt-native-search-view button:focus-visible {outline:3px solid #9e6bcc;outline-offset:3px}
      #searchResults .xt-native-search-cards {display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:26px 16px!important}
      #searchResults .xt-native-search-cards > .xt-native-search-card {min-width:0!important;margin:0!important;width:auto!important;max-width:none!important}
      #searchResults .xt-native-search-cards.is-list {grid-template-columns:1fr!important;gap:0!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card {display:grid!important;grid-template-columns:96px minmax(0,1fr);column-gap:14px;align-items:start;border-bottom:1px solid #e3dfe6;padding:12px 0!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card > a.artwork {grid-column:1;grid-row:1 / span 6;width:96px!important;max-width:96px!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card > a.artwork img {display:block;max-width:100%!important;width:100%!important;height:auto!important}
      #searchResults .xt-native-search-cards.is-list > .xt-native-search-card > :not(a.artwork) {grid-column:2;min-width:0}
      #searchResults a.artwork.xt-coverless {position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:1;background:#f0efed;color:#514b55;text-decoration:none}
      #searchResults a.artwork.xt-coverless img {visibility:hidden}
      #searchResults a.artwork.xt-coverless::after {content:'Cover unavailable';position:absolute;inset:8px;display:flex;align-items:center;justify-content:center;text-align:center;font:600 14px/1.25 Georgia,serif}
      @media(max-width:720px){#searchResults .xt-native-search-cards{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
      @media(max-width:560px){#searchResults.xt-native-search-presenter{padding-inline:16px}
        #searchResults button.xt-search-term-submit{padding-inline:12px}
        #searchResults .xt-native-search-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:20px 12px!important}}
      @media(prefers-reduced-motion:reduce){#searchResults .xt-native-search-cards *{scroll-behavior:auto!important;transition:none!important}}
    `;
    document.head.append(style);
  }

  function installForm(native, { form, term, stocked }, draft = null) {
    const visible = document.createElement('form');
    visible.className = 'xt-visible-search-form';
    visible.setAttribute('action', '/search'); visible.setAttribute('method', 'get');
    const label = document.createElement('label');
    label.className = 'xt-search-term-label';
    label.setAttribute('for', 'xt-native-search-term');
    label.textContent = 'Search all records';
    const input = document.createElement('input');
    input.className = 'xt-search-term-input'; input.id = 'xt-native-search-term';
    input.type = 'search'; input.name = 'term'; input.required = true;
    input.maxLength = 80;
    const route = routeState(stocked.value);
    input.value = draft?.term ?? route.term;
    const stockLabel = document.createElement('label');
    stockLabel.className = 'xt-search-stock-label';
    const stockInput = document.createElement('input');
    stockInput.className = 'xt-search-stock-input';
    stockInput.type = 'checkbox'; stockInput.name = 'stocked';
    stockInput.value = stocked.value; stockInput.checked = draft?.stocked ?? route.stocked;
    stockLabel.append(stockInput, document.createTextNode('Hide out of stock items'));
    const submit = document.createElement('button');
    submit.className = 'xt-search-term-submit'; submit.type = 'submit';
    submit.textContent = 'Search';
    visible.append(label, input, submit, stockLabel);
    visible.addEventListener('submit', event => {
      const current = findSearchForm(native);
      const value = input.value.trim();
      if (!current || current.form !== form || !value || value.length > 80) {
        event.preventDefault();
        if (!current) teardown();
        return;
      }
      input.value = value;
      // Browser GET submission keeps the existing /search route and serialises
      // one term plus the checked stock value using CG's native checkbox value.
    });
    stockInput.addEventListener('change', () => {
      // Native CG checkbox navigates immediately. This uses the same route but
      // carries any search term the shopper has typed into our visible field.
      if (typeof visible.requestSubmit === 'function') visible.requestSubmit(submit);
      else submit.click();
    });
    form.before(visible);
    form.classList.add('xt-native-search-hidden');
    return { form, term, stocked, visible, input, stockInput,
      routeSearch: route.search };
  }

  function guardArt(cards, native) {
    for (const card of cards) {
      const artwork = card.querySelector('a.artwork[href]');
      const img = artwork?.querySelector('img');
      if (!img) continue;
      if (hasMissingArt(img.currentSrc || img.getAttribute('src')) ||
          (img.complete === true && img.naturalWidth === 0)) {
        if (!artwork.classList.contains('xt-coverless')) artwork.classList.add('xt-coverless');
      } else if (img.complete === true && img.naturalWidth > 0 &&
                 artwork.classList.contains('xt-coverless'))
        artwork.classList.remove('xt-coverless');
      if (img.dataset.xtSearchImageGuard === 'rc4') continue;
      img.dataset.xtSearchImageGuard = 'rc4';
      img.addEventListener('error', () => {
        if (mounted?.native === native && native.contains(artwork) &&
            !artwork.classList.contains('xt-coverless'))
          artwork.classList.add('xt-coverless');
      });
      img.addEventListener('load', () => {
        if (mounted?.native === native && native.contains(artwork) &&
            !hasMissingArt(img.currentSrc || img.getAttribute('src')) &&
            artwork.classList.contains('xt-coverless'))
          artwork.classList.remove('xt-coverless');
      });
    }
  }

  function teardown() {
    if (!mounted) return;
    const { native, row, toolbar, searchForm } = mounted;
    toolbar?.remove();
    searchForm.visible.remove();
    searchForm.form.classList.remove('xt-native-search-hidden');
    native.classList.remove('xt-native-search-presenter');
    row?.classList.remove('xt-native-search-cards', 'is-list');
    for (const card of row?.children || []) {
      card.classList.remove('xt-native-search-card');
      card.querySelector('a.artwork[href]')?.classList.remove('xt-coverless');
    }
    delete native.dataset.xtNativeSearchPresenter;
    mounted = null;
  }
  function enhance(native, { restoreFromURL = false } = {}) {
    if (!native) { teardown(); return false; }
    if (mounted && mounted.native !== native) teardown();
    const row = findCardRow(native);
    const form = findSearchForm(native);
    if (!form) { if (mounted?.native === native) teardown(); return false; }
    if (mounted?.native === native && mounted.row === (row?.parent || null) &&
        mounted.searchForm.form === form.form && mounted.searchForm.term === form.term &&
        native.contains(mounted.searchForm.visible)) {
      // CG may replace result cards inside the same row after pagination.
      for (const card of row?.cards || []) {
        if (!card.classList.contains('xt-native-search-card'))
          card.classList.add('xt-native-search-card');
      }
      if (row) guardArt(row.cards, native);
      if (!form.form.classList.contains('xt-native-search-hidden'))
        form.form.classList.add('xt-native-search-hidden');
      const route = routeState(form.stocked.value);
      if (restoreFromURL || route.search !== mounted.searchForm.routeSearch) {
        // Back/Forward may restore a form from BFCache with unsent edits even
        // though the URL is unchanged. The route wins on those navigation events.
        mounted.searchForm.input.value = route.term;
        mounted.searchForm.stockInput.checked = route.stocked;
        mounted.searchForm.routeSearch = route.search;
      }
      return false;
    }
    const routeSearch = routeState(form.stocked.value).search;
    const draft = mounted?.native === native && mounted.searchForm.form === form.form &&
      mounted.searchForm.term === form.term && mounted.searchForm.routeSearch === routeSearch &&
      !restoreFromURL
      ? { term: mounted.searchForm.input.value, stocked: mounted.searchForm.stockInput.checked }
      : null;
    teardown();
    installStyle();
    let toolbar = null;
    if (row) {
      toolbar = document.createElement('div');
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
    }
    const searchForm = installForm(native, form, draft);
    native.classList.add('xt-native-search-presenter');
    row?.parent.classList.add('xt-native-search-cards');
    for (const card of row?.cards || []) card.classList.add('xt-native-search-card');
    native.dataset.xtNativeSearchPresenter = 'rc4';
    mounted = { native, row: row?.parent || null, toolbar, searchForm };
    if (row) guardArt(row.cards, native);
    return true;
  }

  function apply({ restoreFromURL = false } = {}) {
    if (location.pathname.replace(/\/+$/, '') !== '/search') {
      teardown(); return false;
    }
    const native = document.querySelector('#searchResults');
    return enhance(native, { restoreFromURL });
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
    observer.observe(document.body, { childList: true, subtree: true,
      attributes: true, attributeFilter: ['type', 'src', 'class'] });
    window.addEventListener('pageshow', () => apply({ restoreFromURL: true }), { passive: true });
    window.addEventListener('popstate', () => apply({ restoreFromURL: true }), { passive: true });
  }
  return { CONFIG, safeProductPath, findCardRow, findSearchForm, hasMissingArt,
    enhance, apply, start };
});
