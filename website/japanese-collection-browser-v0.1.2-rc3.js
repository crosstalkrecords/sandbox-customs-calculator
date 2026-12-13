/* Crosstalk Records — collection-aware Japanese vinyl browser.
 * Runs only on the published /collection/22/japanese-pressings route. The
 * native Common Ground collection remains the failure and no-script fallback.
 */
((factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.start, { once: true });
    else api.start();
  }
})(() => {
  'use strict';
  const VERSION = '0.1.2-rc3';
  const ROUTE = '/collection/22/japanese-pressings';
  const COLLECTION_ID = 22;
  const PAGE_SIZE = 24;
  const API_PAGE_SIZE = 100;
  const MAX_API_PAGES = 10;
  const ROOT = '[data-xt-japanese-browser]';
  const HOSTS = new Set(['www.crosstalkrecords.com', 'crosstalkrecords.com',
    'crosstalk-records.common-ground.io']);
  const GENRES = ['Rock', 'Pop', 'Electronic', 'Funk / Soul',
    'Folk, World, & Country', 'Jazz', 'Hip Hop', 'Blues', 'Reggae',
    'Stage & Screen', 'Classical', "Children's", 'Non-Music', 'Latin', 'Brass & Military'];
  const FORMATS = ['LP', '7"', '12"', 'EP', 'Single', '45 RPM', 'Reissue',
    'Limited Edition', 'Remastered', 'Record Store Day', 'Compilation', 'Mono'];
  const SORTS = [
    ['recent', 'Recently added'], ['oldest', 'Oldest added'],
    ['artist-az', 'Artist A–Z'], ['artist-za', 'Artist Z–A'],
    ['title-az', 'Title A–Z'], ['title-za', 'Title Z–A'],
    ['price-low', 'Price: low to high'], ['price-high', 'Price: high to low']
  ];
  const STATE_PARAMS = { sort: 'xt_sort', genre: 'xt_genre', format: 'xt_format',
    year: 'xt_year', country: 'xt_country', view: 'xt_view', shown: 'xt_shown' };
  const QUERY = `query CrosstalkJapaneseCollection($pagination: PaginationInput!) {
    collectionItems(id:22,pagination:$pagination,randomise:false) {
      collection { id title handle }
      items {
        id uri type isForbiddenForSale
        data { title country genres releaseDate artists { name } images { uri }
          formats { name descriptions } }
        listings { id secondHand preOrder prices { sale } stock { quantity } }
      }
      pagination { page hasMore limit }
    }
  }`;
  const collator = new Intl.Collator('en-AU', { sensitivity: 'base', numeric: true });
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function assert(ok, message) { if (!ok) throw new Error(message); }
  function productPath(value, id) {
    try {
      const url = new URL(value, 'https://www.crosstalkrecords.com');
      const match = url.pathname.match(/^\/release\/(\d+)(?:\/[^?#]*)?\/?$/i);
      return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
        HOSTS.has(url.hostname) && match?.[1] === String(id) ? url.pathname : null;
    } catch { return null; }
  }
  function imageURL(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password &&
        !/\/MissingItem_[^/]*\.(?:jpe?g|png|webp)$/i.test(url.pathname) ? url.toString() : null;
    } catch { return null; }
  }
  function normalize(item, position) {
    if (item?.type !== 'ReleaseItem' || item.isForbiddenForSale ||
        !/^\d+$/.test(String(item.id))) return null;
    const path = productPath(item.uri, item.id);
    const formats = Array.isArray(item.data?.formats) ? item.data.formats : [];
    if (!path || !formats.some(f => [f?.name, ...(Array.isArray(f?.descriptions) ? f.descriptions : [])]
      .some(s => String(s || '').toLowerCase() === 'vinyl'))) return null;
    const offers = (Array.isArray(item.listings) ? item.listings : []).filter(l =>
      (l?.stock?.quantity === null || (Number.isInteger(l?.stock?.quantity) && l.stock.quantity > 0)) &&
      Number.isFinite(l?.prices?.sale) && l.prices.sale >= 0).sort((a, b) => a.prices.sale - b.prices.sale);
    if (!offers.length) return null;
    const year = item.data?.releaseDate ? new Date(item.data.releaseDate).getUTCFullYear() : null;
    return {
      id: String(item.id), path, position,
      artist: (Array.isArray(item.data?.artists) ? item.data.artists : [])
        .map(a => a?.name).filter(Boolean).join(', ') || 'Various',
      title: String(item.data?.title || 'Untitled'),
      image: (Array.isArray(item.data?.images) ? item.data.images : [])
        .map(i => imageURL(i?.uri)).find(Boolean) || null,
      price: offers[0].prices.sale, offerCount: offers.length,
      preOrder: Boolean(offers[0].preOrder),
      genres: Array.isArray(item.data?.genres) ? item.data.genres : [],
      formats: formats.flatMap(f => [f?.name, ...(Array.isArray(f?.descriptions) ? f.descriptions : [])]),
      country: String(item.data?.country || ''),
      year: Number.isInteger(year) && year >= 1800 && year <= 2100 ? String(year) : ''
    };
  }
  async function fetchAll(transport, signal, onProgress = () => {}) {
    const rows = [], ids = new Set();
    for (let page = 1; page <= MAX_API_PAGES; page++) {
      if (signal?.aborted) throw new Error('Aborted');
      const body = await transport({ query: QUERY,
        variables: { pagination: { page, limit: API_PAGE_SIZE, sort: 'posted', order: -1 } }, signal });
      assert(!body?.errors?.length, 'Collection API error');
      const result = body?.data?.collectionItems;
      assert(result?.collection?.id === COLLECTION_ID && Array.isArray(result.items) &&
        result.pagination?.page === page && typeof result.pagination.hasMore === 'boolean',
        'Unexpected collection response');
      assert(result.items.length || !result.pagination.hasMore, 'Incomplete collection page');
      for (const item of result.items) {
        assert(item?.id && !ids.has(String(item.id)), 'Collection changed during scan');
        ids.add(String(item.id));
        const row = normalize(item, rows.length);
        if (row) rows.push(row);
      }
      onProgress(page);
      if (!result.pagination.hasMore) return rows;
    }
    throw new Error('Collection exceeds complete scan limit');
  }
  async function transport({ query, variables, signal }) {
    const timeout = new AbortController(), timer = setTimeout(() => timeout.abort(), 12000);
    const relay = () => timeout.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL('/graphql', window.location.origin), {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }), signal: timeout.signal
      });
      assert(response.ok, 'Collection request failed');
      return response.json();
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', relay); }
  }
  function sorted(rows, sort) {
    return [...rows].sort((a, b) => {
      if (sort === 'recent') return a.position - b.position;
      if (sort === 'oldest') return b.position - a.position;
      const key = sort.startsWith('artist') ? 'artist' : sort.startsWith('title') ? 'title' : 'price';
      const direction = sort.endsWith('za') || sort === 'price-high' ? -1 : 1;
      const primary = key === 'price' ? a.price - b.price : collator.compare(a[key], b[key]);
      return primary * direction || collator.compare(a.artist, b.artist) ||
        collator.compare(a.title, b.title) || collator.compare(a.id, b.id);
    });
  }
  function matching(rows, facets) {
    return rows.filter(row => (!facets.genre || row.genres.includes(facets.genre)) &&
      (!facets.format || row.formats.includes(facets.format)) &&
      (!facets.year || row.year === facets.year) &&
      (!facets.country || row.country === facets.country));
  }
  function facetOptions(rows) {
    const values = key => new Set(rows.flatMap(row => key === 'genre' ? row.genres :
      key === 'format' ? row.formats : [row[key]]).filter(Boolean));
    return {
      genre: GENRES.filter(v => values('genre').has(v)),
      format: FORMATS.filter(v => values('format').has(v)),
      year: [...values('year')].sort((a, b) => b.localeCompare(a)),
      country: [...values('country')].sort((a, b) => collator.compare(a, b))
    };
  }
  function browseStateFromURL(href, options) {
    const params = new URL(href, 'https://www.crosstalkrecords.com').searchParams;
    const requestedSort = params.get(STATE_PARAMS.sort);
    const sort = SORTS.some(([id]) => id === requestedSort) ? requestedSort : 'recent';
    const facets = {};
    for (const key of ['genre','format','year','country']) {
      const value = params.get(STATE_PARAMS[key]);
      if (value && options[key]?.includes(value)) facets[key] = value;
    }
    const requestedShown = Number(params.get(STATE_PARAMS.shown));
    const shown = Number.isSafeInteger(requestedShown) && requestedShown >= PAGE_SIZE &&
      requestedShown <= 1000 ? Math.ceil(requestedShown / PAGE_SIZE) * PAGE_SIZE : PAGE_SIZE;
    return { sort, facets, view: params.get(STATE_PARAMS.view) === 'list' ? 'list' : 'grid', shown };
  }
  function browseURL(href, state) {
    const url = new URL(href, 'https://www.crosstalkrecords.com');
    Object.values(STATE_PARAMS).forEach(key => url.searchParams.delete(key));
    if (state.sort !== 'recent') url.searchParams.set(STATE_PARAMS.sort, state.sort);
    for (const key of ['genre','format','year','country']) {
      if (state.facets[key]) url.searchParams.set(STATE_PARAMS[key], state.facets[key]);
    }
    if (state.view === 'list') url.searchParams.set(STATE_PARAMS.view, 'list');
    if (state.shown > PAGE_SIZE) url.searchParams.set(STATE_PARAMS.shown, String(state.shown));
    return url.pathname + url.search + url.hash;
  }
  function card(row) {
    const cover = row.image
      ? `<img class="xt-cover" src="${escapeHTML(row.image)}" alt="Cover of ${escapeHTML(row.artist)} — ${escapeHTML(row.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
      : `<span class="xt-cover xt-cover-missing"><small>Cover unavailable</small><strong>${escapeHTML(row.artist)}</strong><span>${escapeHTML(row.title)}</span></span>`;
    const price = 'A$' + new Intl.NumberFormat('en-AU',
      { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(row.price);
    return `<article class="xt-card${row.image ? '' : ' xt-no-image'}"><a href="${escapeHTML(row.path)}">${cover}
      <div class="xt-card-meta"><span class="xt-price">${row.offerCount > 1 ? 'From ' : ''}${escapeHTML(price)}</span>
      ${row.preOrder ? '<span class="xt-condition">Pre-order</span>' : ''}</div>
      <p class="xt-artist">${escapeHTML(row.artist)}</p><p class="xt-title">${escapeHTML(row.title)}</p></a></article>`;
  }
  const CSS = `
    #collection[data-xt-japanese-native-hidden]{display:none!important}
    ${ROOT}{display:block;color:#211c28;font:16px/1.5 Arial,sans-serif}
    ${ROOT} *{box-sizing:border-box}
    ${ROOT} [hidden]{display:none!important}
    ${ROOT} .xt-shell{max-width:1200px;margin:0 auto;padding:38px 16px 50px}
    ${ROOT} h1{font:600 clamp(36px,5vw,62px)/1.05 Georgia,serif;margin:0 0 16px}
    ${ROOT} .xt-heading{border-top:1px solid #d6d2d8;padding-top:22px;margin:0 0 22px}
    ${ROOT} h2{font:600 clamp(30px,4vw,48px)/1.1 Georgia,serif;margin:0}
    ${ROOT} .xt-deck{color:#5b5462;margin:0 0 26px}
    ${ROOT} .xt-site-search{display:flex;align-items:end;gap:10px;margin:0 0 20px}
    ${ROOT} .xt-site-search label{flex:1;font-size:14px;font-weight:700}
    ${ROOT} .xt-site-search input{display:block;width:100%;min-height:48px;margin-top:5px;border:1px solid #bdb7c4;border-radius:9px;padding:10px 14px}
    ${ROOT} .xt-site-search button,${ROOT} .xt-filter-toggle,${ROOT} .xt-more{min-height:44px;border:1px solid #29213d;border-radius:8px;background:#29213d;color:#fff;padding:9px 16px;font-weight:700}
    ${ROOT} .xt-tools{display:flex;gap:12px;align-items:center;margin:0 0 14px;font-size:14px}
    ${ROOT} .xt-tools select,${ROOT} .xt-facet-select{min-height:44px;border:1px solid #bdb7c4;border-radius:8px;padding:7px;background:#fff}
    ${ROOT} .xt-view-controls{display:flex;gap:2px;margin-left:auto;border:1px solid #d8d3dd;border-radius:8px;padding:2px}
    ${ROOT} .xt-view-controls button{min-height:44px;min-width:48px;border:0;border-radius:5px;background:transparent;color:#29213d;padding:6px 10px}
    ${ROOT} .xt-view-controls button[aria-pressed="true"]{background:#29213d;color:#fff}
    ${ROOT} .xt-facets{display:none;border:1px solid #d8d3dd;border-radius:12px;background:#faf9f7;padding:18px;margin:0 0 22px}
    ${ROOT} .xt-facets.xt-inline-open{display:block}
    ${ROOT} .xt-facets h3{font-size:20px;margin:0 0 12px}
    ${ROOT} .xt-facet-fields{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
    ${ROOT} .xt-filter-row{border-top:1px solid #d8d3dd;padding:16px 0}
    ${ROOT} .xt-filter-row label{display:block;font-weight:700;font-size:13px;margin:0 0 8px}
    ${ROOT} .xt-facet-select{display:block;width:100%}
    ${ROOT} .xt-clear{min-height:44px;margin-bottom:14px;border:1px solid #29213d;border-radius:8px;background:#fff;color:#29213d;padding:9px 14px;font-weight:700}
    ${ROOT} .xt-chips{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
    ${ROOT} .xt-chips button{min-height:44px;border:1px solid #d8d3dd;border-radius:22px;background:#fff;color:#29213d;padding:5px 11px;font-size:13px}
    ${ROOT} .xt-chips .xt-clear-link{border:0;text-decoration:underline}
    ${ROOT} .xt-status{display:block;margin:0 0 16px;color:#57515d;font-size:13px}
    ${ROOT} .xt-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:26px 14px}
    ${ROOT} .xt-card{min-width:0}
    ${ROOT} .xt-card a{display:block;color:inherit;text-decoration:none}
    ${ROOT} .xt-card a:hover .xt-title{text-decoration:underline}
    ${ROOT} .xt-cover{width:100%;aspect-ratio:1;object-fit:cover;border-radius:9px;background:#eae7ec}
    ${ROOT} .xt-cover-missing{display:flex;flex-direction:column;justify-content:end;gap:7px;padding:16px;background:#eeeae5;color:#29213d;overflow:hidden}
    ${ROOT} .xt-cover-missing small{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#675e6d}
    ${ROOT} .xt-cover-missing strong{font:600 clamp(16px,2vw,24px)/1.1 Georgia,serif;overflow-wrap:anywhere}
    ${ROOT} .xt-cover-missing span{font-size:13px;line-height:1.25;overflow-wrap:anywhere}
    ${ROOT} .xt-card.xt-no-image .xt-artist,${ROOT} .xt-card.xt-no-image .xt-title{display:none}
    ${ROOT} .xt-card-meta{display:flex;justify-content:space-between;gap:5px;font-size:13px;margin-top:7px}
    ${ROOT} .xt-price{font-weight:700}
    ${ROOT} .xt-condition{font-size:11px;font-weight:700;text-transform:uppercase}
    ${ROOT} .xt-artist{font-size:14px;font-weight:700;margin:5px 0 0}
    ${ROOT} .xt-title{font-size:14px;color:#57515d;margin:0}
    ${ROOT} .xt-more{display:block;margin:30px auto 0}
    ${ROOT} .xt-grid.xt-list{grid-template-columns:1fr;gap:0}
    ${ROOT} .xt-grid.xt-list .xt-card a{display:grid;grid-template-columns:96px minmax(0,1fr);grid-template-rows:auto auto 1fr;gap:0 14px;padding:12px 0;border-bottom:1px solid #e0dce3}
    ${ROOT} .xt-grid.xt-list .xt-cover{grid-column:1;grid-row:1 / span 3;width:96px;height:96px}
    ${ROOT} .xt-grid.xt-list .xt-card-meta{grid-column:2;grid-row:3;justify-content:start;gap:16px}
    ${ROOT} .xt-grid.xt-list .xt-artist{grid-column:2;grid-row:1;margin:0}
    ${ROOT} .xt-grid.xt-list .xt-title{grid-column:2;grid-row:2}
    ${ROOT} .xt-grid.xt-list .xt-card.xt-no-image .xt-artist,${ROOT} .xt-grid.xt-list .xt-card.xt-no-image .xt-title{display:block}
    ${ROOT} .xt-grid.xt-list .xt-cover-missing strong,${ROOT} .xt-grid.xt-list .xt-cover-missing span{display:none}
    ${ROOT} .xt-close,${ROOT} .xt-scrim{display:none}
    ${ROOT} :is(button,a,input,select):focus-visible{outline:3px solid #754baf;outline-offset:3px}
    @media(max-width:850px){
      ${ROOT} .xt-facet-fields{display:block}
      ${ROOT} .xt-close{display:inline-block;float:right;min-width:44px;min-height:44px;border:0;background:transparent;font-size:25px}
      ${ROOT} .xt-facets,${ROOT} .xt-facets.xt-inline-open{display:block;position:fixed;z-index:1000002;top:0;left:0;bottom:0;width:min(340px,88vw);overflow:auto;overscroll-behavior:contain;margin:0;border:0;border-radius:0;padding:20px;background:#faf9f7;transform:translateX(-110%);visibility:hidden;transition:transform .2s}
      ${ROOT} .xt-facets.xt-open{transform:translateX(0);visibility:visible}
      ${ROOT} .xt-scrim.xt-open{display:block;position:fixed;inset:0;z-index:1000001;background:#20192d99}
      ${ROOT} .xt-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
    }
    @media(max-width:590px){
      ${ROOT} .xt-heading{display:block}
      ${ROOT} .xt-site-search{align-items:stretch}
      ${ROOT} .xt-site-search button{align-self:end}
      ${ROOT} .xt-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:25px 12px}
      ${ROOT} .xt-tools{gap:8px;flex-wrap:wrap}
      ${ROOT} .xt-view-controls button{min-width:44px;padding:6px}
    }
    @media(prefers-reduced-motion:reduce){${ROOT} .xt-facets{transition:none}}
  `;
  // Common Ground can swap only #collection and keep <main> across links.
  // The adjacent browser belongs to one specific host for one visit.
  let active = null, failedHost = null;
  function eligible() {
    if (window.location.pathname.replace(/\/$/, '') !== ROUTE) return false;
    const params = new URLSearchParams(window.location.search);
    // Preserve native page-two links and our own stateful browse URLs.
    return !(Number(params.get('page')) > 1) ||
      Object.values(STATE_PARAMS).some(key => params.has(key));
  }
  function mount(native, { query = transport } = {}) {
    if (!eligible() || !native?.isConnected || !native.matches('main > #collection') ||
        native.hasAttribute('data-xt-japanese-mounted')) return null;
    if (active) active.dispose();
    const wasHidden = native.hidden;
    native.setAttribute('data-xt-japanese-mounted', VERSION);
    if (!document.getElementById('xt-japanese-browser-style')) {
      const style = document.createElement('style');
      style.id = 'xt-japanese-browser-style'; style.textContent = CSS;
      document.head.appendChild(style);
    }
    const root = document.createElement('section');
    root.setAttribute('data-xt-japanese-browser', VERSION);
    root.innerHTML = `<div class="xt-shell"><h1>Japanese Pressings</h1>
      <p class="xt-deck">Browse the Japanese pressings in our racks.</p>
      <div class="xt-heading"><h2>Available records</h2></div>
      <form class="xt-site-search" action="/search" method="get"><label>Search all records
        <input type="search" name="term" maxlength="100" required placeholder="Artist or record title"></label><button type="submit">Search</button></form>
      <div class="xt-tools"><button type="button" class="xt-filter-toggle" aria-controls="xt-japanese-filters" aria-expanded="false">Filters</button>
        <label>Sort <select aria-label="Sort">${SORTS.map(([id,label]) => `<option value="${id}">${escapeHTML(label)}</option>`).join('')}</select></label>
        <div class="xt-view-controls" role="group" aria-label="Record view"><button type="button" data-view="grid" aria-label="Grid view" aria-pressed="true">Grid</button><button type="button" data-view="list" aria-label="List view" aria-pressed="false">List</button></div></div>
      <div class="xt-scrim"></div><aside id="xt-japanese-filters" class="xt-facets" aria-label="Record filters"><button type="button" class="xt-close" aria-label="Close filters">×</button><h3>Filters</h3><button type="button" class="xt-clear">Clear filters</button><div class="xt-facet-fields"></div></aside>
      <div class="xt-chips" aria-label="Active filters"></div><span class="xt-status" role="status" aria-live="polite">Loading Japanese pressings…</span>
      <div class="xt-message"></div><div class="xt-grid"></div><button type="button" class="xt-more" hidden>Load more records</button></div>`;
    native.before(root); native.hidden = true;
    const $ = selector => root.querySelector(selector);
    const status = $('.xt-status'), grid = $('.xt-grid'), more = $('.xt-more');
    const panel = $('.xt-facets'), scrim = $('.xt-scrim'), toggle = $('.xt-filter-toggle');
    const chips = $('.xt-chips'), fields = $('.xt-facet-fields');
    let rows = [], current = [], count = 0, sort = 'recent', facets = {},
      view = 'grid', controller = new AbortController();
    let priorOverflow = null;
    function persist(mode = 'push') {
      if (!ownsPage()) return;
      const next = browseURL(window.location.href, { sort, facets, view, shown: count });
      const currentURL = window.location.pathname + window.location.search + window.location.hash;
      if (next === currentURL) return;
      window.history[mode === 'replace' ? 'replaceState' : 'pushState'](window.history.state, '', next);
    }
    function close() {
      panel.classList.remove('xt-open','xt-inline-open'); scrim.classList.remove('xt-open');
      toggle.setAttribute('aria-expanded','false');
      if (priorOverflow !== null) { document.body.style.overflow = priorOverflow; priorOverflow = null; }
    }
    function render(targetShown = PAGE_SIZE) {
      current = sorted(matching(rows, facets), sort); count = 0; grid.replaceChildren();
      $('.xt-message').textContent = current.length ? '' : 'No records matched these filters.';
      more.hidden = !current.length;
      do { loadMore(false); } while (count < targetShown && count < current.length);
      chips.replaceChildren();
      for (const [key,value] of Object.entries(facets)) {
        if (!value) continue;
        const button = document.createElement('button'); button.type='button';
        button.textContent = `${{genre:'Genre',format:'Format / edition',year:'Release year',country:'Country'}[key]}: ${value} ×`;
        button.setAttribute('aria-label',`Remove ${key}: ${value}`);
        button.addEventListener('click', () => { delete facets[key]; fields.querySelector(`[data-facet="${key}"]`).value=''; render(); persist(); });
        chips.appendChild(button);
      }
      if (chips.children.length) {
        const clear = document.createElement('button'); clear.type='button'; clear.className='xt-clear-link';
        clear.textContent='Clear all'; clear.addEventListener('click', clearFilters); chips.appendChild(clear);
      }
    }
    function loadMore(save = true) {
      const next = current.slice(count, count + PAGE_SIZE);
      grid.insertAdjacentHTML('beforeend', next.map(card).join('')); count += next.length;
      status.textContent = `${count} of ${current.length} records shown`;
      more.hidden = count >= current.length;
      if (save && next.length) persist('replace');
    }
    function clearFilters() {
      facets={}; fields.querySelectorAll('select').forEach(s => s.value=''); render(); persist();
    }
    function buildFields(options) {
      fields.innerHTML = Object.entries({genre:'Genre',format:'Format / edition',year:'Release year',country:'Country'})
        .filter(([key]) => options[key].length).map(([key,label]) => `<div class="xt-filter-row"><label>${label}
          <select class="xt-facet-select" data-facet="${key}" aria-label="${label}"><option value="">Any ${label.toLowerCase()}</option>
          ${options[key].map(v => `<option value="${escapeHTML(v)}">${escapeHTML(v)}</option>`).join('')}</select></label></div>`).join('');
      fields.addEventListener('change', event => {
        const key = event.target?.getAttribute('data-facet');
        if (!Object.hasOwn(options,key) || !options[key].includes(event.target.value) && event.target.value) return;
        if (event.target.value) facets[key]=event.target.value; else delete facets[key]; render(); persist();
      });
    }
    function setView(next, save = false) {
      view = next === 'list' ? 'list' : 'grid';
      grid.classList.toggle('xt-list',view === 'list');
      root.querySelector('[data-view="grid"]').setAttribute('aria-pressed',String(view === 'grid'));
      root.querySelector('[data-view="list"]').setAttribute('aria-pressed',String(view === 'list'));
      if (save) persist();
    }
    function restore() {
      if (!ownsPage() || !rows.length) return;
      const saved = browseStateFromURL(window.location.href, facetOptions(rows));
      sort=saved.sort; facets=saved.facets;
      $('select[aria-label="Sort"]').value=sort;
      fields.querySelectorAll('[data-facet]').forEach(select => {
        select.value=facets[select.getAttribute('data-facet')] || '';
      });
      setView(saved.view); render(saved.shown);
    }
    toggle.addEventListener('click', () => {
      if (window.matchMedia('(max-width:850px)').matches) {
        if (priorOverflow === null) priorOverflow = document.body.style.overflow;
        panel.classList.add('xt-open'); scrim.classList.add('xt-open'); document.body.style.overflow='hidden';
        $('.xt-close').focus();
      } else panel.classList.toggle('xt-inline-open');
      toggle.setAttribute('aria-expanded',String(panel.classList.contains('xt-open')||panel.classList.contains('xt-inline-open')));
    });
    $('.xt-close').addEventListener('click', close); scrim.addEventListener('click',close);
    root.addEventListener('keydown', e => { if (e.key==='Escape') close(); });
    $('.xt-clear').addEventListener('click',clearFilters);
    $('select[aria-label="Sort"]').addEventListener('change', e => { sort=e.target.value; render(); persist(); });
    more.addEventListener('click',() => loadMore());
    root.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () =>
      setView(button.getAttribute('data-view'),true)));
    window.addEventListener('popstate',restore,{passive:true});
    grid.addEventListener('error', event => {
      const image=event.target; if (!image?.matches?.('img.xt-cover')) return;
      const tile=document.createElement('span'); tile.className='xt-cover xt-cover-missing';
      const artist=image.closest('.xt-card')?.querySelector('.xt-artist')?.textContent || 'Various';
      const title=image.closest('.xt-card')?.querySelector('.xt-title')?.textContent || '';
      tile.innerHTML=`<small>Cover unavailable</small><strong>${escapeHTML(artist)}</strong><span>${escapeHTML(title)}</span>`;
      image.replaceWith(tile); tile.closest('.xt-card')?.classList.add('xt-no-image');
    }, true);
    function ownsPage() {
      return active?.root === root && eligible() && root.isConnected && native.isConnected &&
        native.matches('main > #collection') && native.parentNode === root.parentNode;
    }
    function dispose() {
      if (active?.root !== root) return;
      active = null;
      window.removeEventListener('popstate', restore);
      close();
      controller.abort();
      root.remove();
      native.hidden = wasHidden;
      native.removeAttribute('data-xt-japanese-native-hidden');
      native.removeAttribute('data-xt-japanese-mounted');
    }
    active = { root, native, dispose, abort: dispose };
    fetchAll(query, controller.signal, page => {
      if (ownsPage()) status.textContent = `Loading Japanese pressings… ${page} pages checked`;
    }).then(result => {
      if (!ownsPage()) return dispose();
      rows = result;
      buildFields(facetOptions(rows));
      if (rows.length) restore();
      else render();
      native.setAttribute('data-xt-japanese-native-hidden', '');
    }).catch(() => {
      // Do not retry on the DOM change caused by our own fallback.
      if (ownsPage()) failedHost = native;
      dispose();
    });
    return active;
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    let pending = false;
    function scan() {
      // Most mutations are on unrelated pages. Never scan their trees.
      if (!eligible()) {
        failedHost = null;
        active?.dispose();
        return;
      }
      const native = document.querySelector('main > #collection');
      if (active && (native !== active.native || !active.root.isConnected ||
          active.root.parentNode !== native.parentNode)) active.dispose();
      if (failedHost && native !== failedHost) failedHost = null;
      if (!pending && native && !active && native !== failedHost) mount(native);
    }
    // Check both sides of an in-page navigation. The URL and the page
    // element may be replaced in either order, including on Back/Forward.
    new MutationObserver(scan).observe(document.body || document.documentElement,
      {childList:true, subtree:true});
    function routeChanged() {
      if (!eligible()) { scan(); return; }
      // A history event can precede the replacement of another collection.
      // Tear down immediately on exit, but wait one frame before re-entry.
      if (pending || active) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; scan(); });
    }
    window.addEventListener('popstate', routeChanged, {passive:true});
    window.addEventListener('pageshow', scan, {passive:true});
    window.navigation?.addEventListener('currententrychange', routeChanged);
    scan();
  }
  return {VERSION,ROUTE,QUERY,normalize,fetchAll,sorted,matching,facetOptions,
    browseStateFromURL,browseURL,mount,start};
});
