/* Crosstalk Records — isolated Common Ground vinyl browser candidate.
 *
 * Versioned staging candidate. Mount only inside the New/Sealed and Used article placeholders.
 * The article must contain a working native collection link inside the root:
 *
 * <div data-xt-vinyl-browser data-xt-category="sealed">
 *   <p data-xt-native-fallback>Browse <a href="/catalogue?stock=instock&amp;condition=new">new vinyl</a> in the standard catalogue.</p>
 * </div>
 *
 * Use data-xt-category="used" and
 * /catalogue?stock=instock&amp;condition=secondhand for Used.
 * This script makes public read-only same-origin GraphQL queries. Product cards
 * link to Common Ground release pages; basket and checkout stay native.
 */
((host, factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.start, { once: true });
    else api.start();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const VERSION = '0.1.8-rc9';
  const ROOT_SELECTOR = '[data-xt-vinyl-browser]';
  const STYLE_ID = 'xt-vinyl-browser-style';
  // The shared theme script must do no work on Customs, checkout, or the rest
  // of the shop. Add a route here only after verifying its published slug.
  const CATEGORY_ROUTES = new Set(['/newsealed-vinyl', '/used-vinyl']);
  const PAGE_SIZE = 24;
  const MAX_PAGES_PER_BATCH = 3;
  // Stay outside the operating system's outermost Back gesture zone. The
  // button remains the reliable way to open filters on browsers that reserve
  // more of the edge. Require an intentional horizontal motion before acting.
  const SWIPE = Object.freeze({ edgeMin: 32, edgeMax: 66, intent: 40,
    distance: 72, vertical: 32, ratio: 1.7 });
  const PRODUCT_HOSTS = new Set([
    'crosstalkrecords.com', 'www.crosstalkrecords.com', 'crosstalk-records.common-ground.io'
  ]);
  const CATEGORIES = Object.freeze({
    sealed: { condition: 'new', secondHand: false, label: 'new vinyl',
      fallback: '/catalogue?stock=instock&condition=new' },
    used: { condition: 'secondhand', secondHand: true, label: 'used vinyl',
      fallback: '/catalogue?stock=instock&condition=secondhand' }
  });
  // Both the metadata keys and filter input shapes were verified on this shop.
  // CG returns fragmented and composite genre metadata alongside proper genre
  // values. These exact values were seen in this shop's filter response. Keep
  // their original spelling for the server query; do not split or rename them.
  // Format is also curated because CG returns vague/duplicate descriptors.
  const FACETS = Object.freeze({
    genre: { label: 'Genre', allLabel: 'Any genre', key: 'genres', field: 'genres', input: 'string',
      allowed: ['Rock', 'Pop', 'Electronic', 'Funk / Soul', 'Folk, World, & Country',
        'Jazz', 'Hip Hop', 'Blues', 'Reggae', 'Stage & Screen', 'Classical',
        "Children's", 'Non-Music', 'Latin', 'Brass & Military'] },
    format: { label: 'Format / edition', allLabel: 'Any format / edition',
      key: 'Format descriptions', field: 'formatDescriptions', input: 'string',
      allowed: ['LP', '7"', '12"', 'EP', 'Single', '45 RPM', 'Reissue',
        'Limited Edition', 'Remastered', 'Record Store Day', 'Compilation', 'Mono'] },
    year: { label: 'Release year', allLabel: 'Any release year',
      key: 'years', field: 'years', input: 'year' },
    country: { label: 'Country', allLabel: 'Any country',
      key: 'countries', field: 'countries', input: 'string' }
  });
  // Search and sort need a verified CG server-side mapping. There is no
  // misleading client-only search of the 24 currently loaded cards.
  const SEARCH = Object.freeze({ enabled: false, verified: false, field: null });
  const SORTS = Object.freeze({ enabled: false, verified: false, options: [] });

  const QUERY = `query CrosstalkVinylBrowser($filters: InventoryFiltersInput!, $pagination: PaginationInput!) {
    inventoryItems(filters: $filters, pagination: $pagination) {
      items {
        id uri type isForbiddenForSale
        data { title genres artists { name join } images { uri } formats { name descriptions } }
        listings { id secondHand preOrder available prices { sale } stock { quantity } }
      }
      pagination { page hasMore }
    }
  }`;
  const FACET_QUERY = `query CrosstalkVinylFilters($filters: InventoryFiltersInput!, $pagination: PaginationInput!) {
    inventoryFiltersPagination(filters: $filters, pagination: $pagination) {
      filters { key type layout options { _id matches id selected } }
      pages
    }
  }`;

  function assertion(ok, message) { if (!ok) throw new Error(message); }
  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function safeProductPath(value, expectedId = null) {
    try {
      const url = new URL(value, 'https://www.crosstalkrecords.com');
      const match = url.pathname.match(/^\/release\/(\d+)(?:\/[^?#]*)?\/?$/i);
      if (url.protocol !== 'https:' || url.username || url.password || url.port ||
          !PRODUCT_HOSTS.has(url.hostname) || !match ||
          (expectedId != null && match[1] !== String(expectedId))) return null;
      return url.pathname; // same-origin native release, without API-supplied query or hash
    } catch { return null; }
  }
  function safeImageURL(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password ||
          /\/MissingItem_[^/]*\.(?:jpe?g|png|webp)$/i.test(url.pathname)) return null;
      return url.toString();
    } catch { return null; }
  }
  function parseFacetResponse(body, definitions = FACETS) {
    assertion(!body?.errors?.length, 'GraphQL filter errors');
    const groups = body?.data?.inventoryFiltersPagination?.filters;
    assertion(Array.isArray(groups), 'Unexpected CG filter response');
    const result = {};
    for (const [name, definition] of Object.entries(definitions)) {
      const group = groups.find(group => group?.key === definition.key && group.type === 'string');
      const seen = new Set(), options = [];
      for (const option of Array.isArray(group?.options) ? group.options : []) {
        const value = option?._id;
        // CG's inStock metadata can still include zero-stock offers. Matches
        // only screens empty API choices; it is never shown as a record count.
        if (typeof value !== 'string' || !value.trim() || value !== value.trim() ||
            value.length > 120 || (definition.allowed && !definition.allowed.includes(value)) ||
            (definition.input === 'year' && !/^(18|19|20)\d{2}$/.test(value)) ||
            !Number.isFinite(option.matches) || option.matches <= 0 || seen.has(value)) continue;
        seen.add(value); options.push({ value, label: value });
      }
      result[name] = { ...definition, options };
    }
    return result;
  }
  function buildVariables({ category, page = 1, facets = {}, search = '', sort = '' },
    { categories = CATEGORIES, facetConfig = {}, searchConfig = SEARCH, sortConfig = SORTS } = {}) {
    const preset = categories[category];
    assertion(preset && typeof preset.condition === 'string' && preset.condition, 'Unverified category');
    assertion(Number.isInteger(page) && page > 0, 'Invalid server page');
    const filters = { stock: 'inStock', condition: preset.condition, formats: ['Vinyl'] };
    for (const [name, value] of Object.entries(facets)) {
      if (!value) continue;
      const facet = facetConfig[name];
      assertion(facet && Object.hasOwn(FACETS, name) &&
        facet.field === FACETS[name].field && facet.key === FACETS[name].key &&
        facet.input === FACETS[name].input && Array.isArray(facet.options), 'Unverified facet: ' + name);
      const option = facet.options.find(option => option.value === value);
      assertion(option, 'Unknown facet value: ' + name);
      if (facet.input === 'year') {
        assertion(/^(18|19|20)\d{2}$/.test(option.value), 'Invalid release year');
        filters[facet.field] = [Number(option.value)];
      } else {
        filters[facet.field] = [option.value];
      }
    }
    if (search.trim()) {
      assertion(searchConfig.enabled && searchConfig.verified &&
        /^[A-Za-z][A-Za-z0-9]*$/.test(searchConfig.field || ''), 'Full-catalogue search not verified');
      filters[searchConfig.field] = search.trim().slice(0, 100);
    }
    const pagination = { page, limit: PAGE_SIZE, sort: 'created', order: -1 };
    if (sort) {
      assertion(sortConfig.enabled && sortConfig.verified, 'Sort mapping not verified');
      const entry = sortConfig.options.find(option => option.id === sort && option.verified);
      assertion(entry && typeof entry.field === 'string' && Number.isInteger(entry.order), 'Unknown sort mapping');
      pagination.sort = entry.field;
      pagination.order = entry.order;
    }
    return { filters, pagination };
  }
  function normalizeItem(item, category, { categories = CATEGORIES } = {}) {
    const preset = categories[category];
    if (!preset || item?.type !== 'ReleaseItem' || item.isForbiddenForSale) return null;
    // The URI was proven in this shop; never accept a link to another release.
    const path = safeProductPath(item.uri, item.id);
    if (!path || !/^\d+$/.test(String(item.id))) return null;
    const format = item.data?.formats || [];
    if (!Array.isArray(format) || !format.some(f =>
      [f?.name, ...(Array.isArray(f?.descriptions) ? f.descriptions : [])]
        .some(s => String(s || '').toLowerCase() === 'vinyl'))) return null;
    const eligible = (Array.isArray(item.listings) ? item.listings : []).filter(listing => {
      const quantity = listing?.stock?.quantity;
      return listing?.secondHand === preset.secondHand &&
        // Common Ground uses null for untracked / always-available stock. Its
        // 'available' field is a Date, not a Boolean stock flag.
        (quantity === null || (Number.isInteger(quantity) && quantity > 0)) &&
        Number.isFinite(listing?.prices?.sale) && listing.prices.sale >= 0;
    }).sort((a, b) => a.prices.sale - b.prices.sale);
    if (!eligible.length) return null;
    // The old CG catalogue substitutes a shop-wide purple MissingItem graphic.
    // This image-first browse skips records without real artwork. They remain
    // available via the native search/catalogue and on their product pages.
    const image = (Array.isArray(item.data?.images) ? item.data.images : [])
      .map(image => safeImageURL(image?.uri)).find(Boolean);
    if (!image) return null;
    const artist = (Array.isArray(item.data?.artists) ? item.data.artists : [])
      .map(a => a?.name).filter(Boolean).join(', ') || 'Various';
    return {
      id: String(item.id), path, artist, title: String(item.data?.title || 'Untitled'),
      image, price: eligible[0].prices.sale,
      offerCount: eligible.length, condition: preset.secondHand ? 'Used' : 'New',
      preOrder: Boolean(eligible[0].preOrder)
    };
  }
  function parseResponse(body, category, options = {}) {
    assertion(!body?.errors?.length, 'GraphQL errors');
    const result = body?.data?.inventoryItems;
    assertion(Array.isArray(result?.items) && typeof result?.pagination?.hasMore === 'boolean',
      'Unexpected CG inventory response');
    return { rows: result.items.map(item => normalizeItem(item, category, options)).filter(Boolean),
      hasMore: result.pagination.hasMore, rawCount: result.items.length };
  }
  async function fetchPage({ category, page, facets = {}, search = '', sort = '' },
    { transport, config, signal } = {}) {
    assertion(typeof transport === 'function', 'Transport missing');
    const variables = buildVariables({ category, page, facets, search, sort }, config);
    return parseResponse(await transport({ query: QUERY, variables, signal }), category, config);
  }
  async function fetchFacetOptions({ category, facets = {} },
    { transport, config = {}, signal } = {}) {
    assertion(typeof transport === 'function', 'Transport missing');
    const variables = buildVariables({ category, facets }, config);
    variables.pagination.limit = 5; // Account-proven metadata query shape.
    const body = await transport({ query: FACET_QUERY, variables, signal });
    return parseFacetResponse(body);
  }
  async function collectBatch({ category, page = 1, facets = {}, search = '', sort = '' },
    { transport, config, signal, targetRows = PAGE_SIZE, maxPages = MAX_PAGES_PER_BATCH,
      seen = new Set() } = {}) {
    assertion(Number.isInteger(maxPages) && maxPages > 0 && maxPages <= 5, 'Invalid batch bound');
    const rows = [];
    let hasMore = true, scannedPages = 0, nextPage = page;
    while (hasMore && scannedPages < maxPages && rows.length < targetRows) {
      if (signal?.aborted) throw new Error('Aborted');
      const batch = await fetchPage({ category, page: nextPage, facets, search, sort },
        { transport, config, signal });
      for (const row of batch.rows) {
        if (!seen.has(row.id)) { seen.add(row.id); rows.push(row); }
      }
      scannedPages++;
      hasMore = batch.hasMore;
      nextPage++;
    }
    return { rows, hasMore, nextPage: hasMore ? nextPage : null, scannedPages };
  }
  async function sameOriginTransport({ query, variables, signal }) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 12000);
    const relay = () => timeout.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL('/graphql', window.location.origin), {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }), signal: timeout.signal
      });
      assertion(response.ok, 'CG inventory request failed');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', relay);
    }
  }

  const CSS = `
    .column > .block.embed + .block.mb-gutter-2x.collection[data-xt-vinyl-browser-native-hidden]{display:none!important}
    ${ROOT_SELECTOR}{display:block;color:#211c28;font:16px/1.5 Arial,sans-serif}
    ${ROOT_SELECTOR} *{box-sizing:border-box}
    ${ROOT_SELECTOR} [hidden]{display:none!important}
    ${ROOT_SELECTOR} .xt-shell{max-width:1200px;margin:0 auto;padding:28px 16px 48px}
    ${ROOT_SELECTOR} .xt-heading{display:flex;justify-content:space-between;align-items:end;gap:20px;border-top:1px solid #d6d2d8;padding-top:22px;margin-bottom:24px}
    ${ROOT_SELECTOR} h2{font:600 clamp(31px,4vw,48px)/1.1 Georgia,serif;margin:0}
    ${ROOT_SELECTOR} .xt-heading p{font-size:14px;color:#5b5462;margin:0}
    ${ROOT_SELECTOR} .xt-layout{display:grid;grid-template-columns:220px minmax(0,1fr);gap:28px}
    ${ROOT_SELECTOR} .xt-layout.xt-no-facets{grid-template-columns:minmax(0,1fr)}
    ${ROOT_SELECTOR} .xt-facets{border-top:3px solid #29213d;padding-top:16px}
    ${ROOT_SELECTOR} .xt-facets h3{font-size:20px;margin:0 0 12px}
    ${ROOT_SELECTOR} .xt-filter-row{border-top:1px solid #d8d3dd;padding:16px 0}
    ${ROOT_SELECTOR} .xt-filter-row label{display:block;font-weight:700;font-size:13px;margin:0 0 8px}
    ${ROOT_SELECTOR} .xt-facet-select{display:block;width:100%;min-height:44px;border:1px solid #bdb7c4;border-radius:8px;padding:7px;background:white}
    ${ROOT_SELECTOR} [data-xt-clear]{min-height:44px;margin-bottom:14px;border:1px solid #29213d;border-radius:8px;background:white;color:#29213d;padding:9px 14px;font-weight:700}
    ${ROOT_SELECTOR} button,${ROOT_SELECTOR} input,${ROOT_SELECTOR} select{font:inherit}
    ${ROOT_SELECTOR} button{cursor:pointer}
    ${ROOT_SELECTOR} :is(button,a,input,select):focus-visible{outline:3px solid #754baf;outline-offset:3px}
    ${ROOT_SELECTOR} .xt-search{width:100%;min-height:48px;border:1px solid #bdb7c4;border-radius:9px;padding:10px 14px}
    ${ROOT_SELECTOR} .xt-site-search{display:flex;align-items:end;gap:10px;margin:0 0 20px}
    ${ROOT_SELECTOR} .xt-site-search label{flex:1;font-size:14px;font-weight:700}
    ${ROOT_SELECTOR} .xt-site-search input{display:block;width:100%;min-height:48px;margin-top:5px;border:1px solid #bdb7c4;border-radius:9px;padding:10px 14px}
    ${ROOT_SELECTOR} .xt-site-search button{min-height:48px;border:0;border-radius:9px;padding:9px 17px;background:#29213d;color:white;font-weight:700}
    ${ROOT_SELECTOR} .xt-tools{display:flex;gap:12px;justify-content:space-between;align-items:center;margin:0 0 18px;font-size:14px}
    ${ROOT_SELECTOR} .xt-tools select{min-height:44px;border:1px solid #bdb7c4;border-radius:8px;padding:7px}
    ${ROOT_SELECTOR} .xt-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:26px 14px}
    ${ROOT_SELECTOR} .xt-card{min-width:0}
    ${ROOT_SELECTOR} .xt-card a{display:block;color:inherit;text-decoration:none}
    ${ROOT_SELECTOR} .xt-card a:hover .xt-title{text-decoration:underline}
    ${ROOT_SELECTOR} .xt-cover{width:100%;aspect-ratio:1;object-fit:cover;border-radius:9px;background:#eae7ec}
    ${ROOT_SELECTOR} .xt-cover-missing{display:grid;place-items:center;padding:12px;text-align:center;color:#675e6d}
    ${ROOT_SELECTOR} .xt-card-meta{display:flex;justify-content:space-between;gap:5px;font-size:13px;margin-top:7px}
    ${ROOT_SELECTOR} .xt-price{font-weight:700}
    ${ROOT_SELECTOR} .xt-condition{font-size:11px;font-weight:700;text-transform:uppercase}
    ${ROOT_SELECTOR} .xt-artist{font-size:14px;font-weight:700;margin:5px 0 0}
    ${ROOT_SELECTOR} .xt-title{font-size:14px;color:#57515d;margin:0}
    ${ROOT_SELECTOR} .xt-message{margin:18px 0;color:#4e4654}
    ${ROOT_SELECTOR} .xt-empty-clear{min-height:44px;margin-top:8px;border:1px solid #29213d;border-radius:8px;background:#29213d;color:white;padding:9px 16px;font-weight:700}
    ${ROOT_SELECTOR} .xt-error{padding:13px;border:1px solid #bd4b4b;background:#fff5f5}
    ${ROOT_SELECTOR} .xt-native-fallback{max-width:1168px;margin:0 auto 36px;padding:12px 16px;border-top:1px solid #d6d2d8;color:#5b5462;font-size:13px}
    ${ROOT_SELECTOR} .xt-native-fallback a{color:#29213d;text-decoration:underline;text-underline-offset:3px;font-weight:700}
    ${ROOT_SELECTOR} .xt-more,${ROOT_SELECTOR} .xt-mobile-filters{min-height:44px;border:1px solid #29213d;border-radius:8px;background:#29213d;color:white;padding:9px 16px;font-weight:700}
    ${ROOT_SELECTOR} .xt-more{display:block;margin:30px auto 0}
    ${ROOT_SELECTOR} .xt-mobile-filters,${ROOT_SELECTOR} .xt-close{display:none}
    ${ROOT_SELECTOR} .xt-scrim{display:none}
    @media(max-width:850px){
      ${ROOT_SELECTOR} .xt-layout{display:block}
      ${ROOT_SELECTOR} .xt-mobile-filters,${ROOT_SELECTOR} .xt-close{display:inline-block}
      ${ROOT_SELECTOR} .xt-facets{position:fixed;z-index:1000002;top:0;left:0;bottom:0;width:min(340px,88vw);overflow:auto;overscroll-behavior:contain;padding:20px;background:#faf9f7;transform:translateX(-110%);visibility:hidden;transition:transform .2s}
      ${ROOT_SELECTOR} .xt-facets.xt-open{transform:translateX(0);visibility:visible}
      ${ROOT_SELECTOR} .xt-close{float:right;min-width:44px;min-height:44px;border:0;background:transparent;font-size:25px}
      ${ROOT_SELECTOR} .xt-scrim.xt-open{display:block;position:fixed;inset:0;z-index:1000001;background:#20192d99}
      ${ROOT_SELECTOR} .xt-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
    }
    @media(max-width:590px){
      ${ROOT_SELECTOR} .xt-heading{display:block}
      ${ROOT_SELECTOR} .xt-heading p{margin-top:10px}
      ${ROOT_SELECTOR} .xt-site-search{align-items:stretch}
      ${ROOT_SELECTOR} .xt-site-search button{align-self:end}
      ${ROOT_SELECTOR} .xt-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:25px 12px}
      ${ROOT_SELECTOR} .xt-tools{align-items:start;flex-wrap:wrap}
    }
    @media(prefers-reduced-motion:reduce){${ROOT_SELECTOR} .xt-facets{transition:none}}
  `;
  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }
  // These two Common Ground Articles have an Embed block followed immediately
  // by their native Collection block. Never target other collections or routes.
  function nativeCollectionFor(root) {
    if (!CATEGORY_ROUTES.has(window.location.pathname.replace(/\/$/, ''))) return null;
    const embed = root?.parentElement, column = embed?.parentElement;
    const collection = embed?.nextElementSibling;
    if (!embed?.matches?.('.block.embed') || !column?.matches?.('.column') ||
        column.children?.length !== 2 || column.firstElementChild !== embed ||
        column.lastElementChild !== collection ||
        !collection?.matches?.('.block.mb-gutter-2x.collection')) return null;
    return collection;
  }
  function cardHTML(row) {
    const image = row.image
      ? `<img class="xt-cover" src="${escapeHTML(row.image)}" alt="Cover of ${escapeHTML(row.artist)} — ${escapeHTML(row.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
      : '<span class="xt-cover xt-cover-missing">Cover image unavailable</span>';
    const price = 'A$' + new Intl.NumberFormat('en-AU', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }).format(row.price);
    return `<article class="xt-card"><a href="${escapeHTML(row.path)}">${image}
      <div class="xt-card-meta"><span class="xt-price">${row.offerCount > 1 ? 'From ' : ''}${escapeHTML(price)}</span>
      ${row.preOrder ? '<span class="xt-condition">Pre-order</span>' : ''}</div>
      <p class="xt-artist">${escapeHTML(row.artist)}</p><p class="xt-title">${escapeHTML(row.title)}</p></a></article>`;
  }
  function mount(root, { transport = sameOriginTransport, config = {} } = {}) {
    const category = root?.getAttribute('data-xt-category');
    const preset = (config.categories || CATEGORIES)[category];
    const fallback = root?.querySelector('[data-xt-native-fallback]');
    const fallbackAnchor = fallback?.querySelector('a[href]');
    if (!preset || !fallbackAnchor) return null;
    try {
      const nativeURL = new URL(fallbackAnchor.href, document.baseURI);
      const expected = new URL(preset.fallback, window.location.origin);
      if (nativeURL.origin !== window.location.origin ||
          nativeURL.pathname.replace(/\/$/, '') !== expected.pathname ||
          nativeURL.search !== expected.search) return null;
    } catch { return null; }
    // The old family script must not hide cards after this component has counted
    // them. This browser chooses one eligible offer per release item itself.
    root.setAttribute('data-xt-family-ignore', '');
    ensureStyle();
    const searchConfig = config.searchConfig || SEARCH;
    const sortConfig = config.sortConfig || SORTS;
    const app = document.createElement('div');
    app.className = 'xt-shell';
    app.innerHTML = `<div class="xt-heading"><h2>Available records</h2>
      <p>Prices and availability are confirmed on each record page.</p></div>
      <div class="xt-layout"><div class="xt-scrim" data-xt-scrim></div>
      <aside class="xt-facets" data-xt-facets aria-label="Record filters"><button type="button" class="xt-close" data-xt-close aria-label="Close filters">×</button><h3>Filters</h3>
        <button type="button" data-xt-clear>Clear filters</button><div data-xt-facet-fields></div>
      </aside><div class="xt-results">
        <form class="xt-site-search" action="/search" method="get">
          <label>Search all records
            <input type="search" name="term" maxlength="100" required placeholder="Artist or record title">
          </label><button type="submit">Search</button>
        </form>
        ${searchConfig.enabled && searchConfig.verified && searchConfig.field ? '<label>Search the catalogue <input class="xt-search" type="search" data-xt-search placeholder="Artist or record title"></label>' : ''}
        <div class="xt-tools"><div><button type="button" class="xt-mobile-filters" data-xt-open aria-expanded="false">Filters</button>
          <span data-xt-status role="status" aria-live="polite">Loading records…</span></div>
          ${sortConfig.enabled && sortConfig.verified ? `<label>Sort <select data-xt-sort>
            ${sortConfig.options.filter(option => option.verified).map(option => `<option value="${escapeHTML(option.id)}">${escapeHTML(option.label)}</option>`).join('')}</select></label>` : ''}
        </div><div class="xt-message" data-xt-message></div><div class="xt-grid" data-xt-grid></div>
        <button type="button" class="xt-more" data-xt-more hidden>Load more records</button>
      </div></div>`;
    root.appendChild(app);
    // Reuse the Article's already-validated native URL as one quiet secondary
    // route for stock whose cover photo is still missing. Moving the same
    // element below the browser leaves a single link on success and failure;
    // without JavaScript, the original Article link remains in place.
    fallbackAnchor.textContent = `Full ${preset.label} catalogue — includes records awaiting cover photos`;
    fallback.replaceChildren(fallbackAnchor);
    fallback.classList.add('xt-native-fallback');
    root.appendChild(fallback);
    const $ = selector => app.querySelector(selector);
    const grid = $('[data-xt-grid]'), status = $('[data-xt-status]');
    const message = $('[data-xt-message]'), more = $('[data-xt-more]');
    const scrim = $('[data-xt-scrim]'), panel = $('[data-xt-facets]'), openButton = $('[data-xt-open]');
    const fields = $('[data-xt-facet-fields]'), clear = $('[data-xt-clear]');
    const nativeCollection = nativeCollectionFor(root);
    function hideNativeCollection(hidden) {
      if (!nativeCollection) return;
      if (hidden && nativeCollectionFor(root) === nativeCollection)
        nativeCollection.setAttribute('data-xt-vinyl-browser-native-hidden', '');
      else nativeCollection.removeAttribute('data-xt-vinyl-browser-native-hidden');
    }
    // The no-script page remains the original native Collection. Once this
    // browser mounts, keep that older grid (and its purple missing-cover tile)
    // out of view during the request; bring it back only on a request failure.
    hideNativeCollection(true);
    panel.hidden = true; openButton.hidden = true; clear.hidden = true;
    $('.xt-layout').classList.add('xt-no-facets');
    let state = { facets: {}, search: '', sort: '', nextPage: 1, hasMore: true,
      facetConfig: {}, facetGeneration: 0, facetActive: null,
      seen: new Set(), count: 0, emptyBatches: 0, generation: 0, busy: false, active: null };
    let previousBodyOverflow = null, routeGuardTimer = null;
    function closePanel(restoreFocus = true) {
      if (routeGuardTimer !== null) {
        clearInterval(routeGuardTimer); routeGuardTimer = null;
      }
      const wasOpen = panel.classList.contains('xt-open');
      panel.classList.remove('xt-open'); scrim.classList.remove('xt-open');
      panel.removeAttribute('role'); panel.removeAttribute('aria-modal');
      openButton.setAttribute('aria-expanded', 'false');
      if (previousBodyOverflow !== null && document.body?.style) {
        document.body.style.overflow = previousBodyOverflow;
        previousBodyOverflow = null;
      }
      if (wasOpen && restoreFocus) openButton.focus({ preventScroll: true });
    }
    function openPanel() {
      if (!isMobileCategory() || panel.classList.contains('xt-open')) return;
      if (document.body?.style && previousBodyOverflow === null) {
        previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
      }
      panel.classList.add('xt-open'); scrim.classList.add('xt-open');
      panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
      openButton.setAttribute('aria-expanded', 'true');
      $('[data-xt-close]').focus({ preventScroll: true });
      // CG may use same-document navigation without popstate or a fresh DOM.
      // Check only while this drawer is open so its body lock cannot outlive
      // the category route, even in that navigation mode.
      if (routeGuardTimer !== null) clearInterval(routeGuardTimer);
      routeGuardTimer = setInterval(syncVisibility, 300);
    }
    // The document listener lets a customer begin near the viewport's edge,
    // even above the catalogue. The panel listener handles swiping it away.
    // Only one touch is tracked; an ordinary tap, vertical scroll, product
    // carousel swipe, or a gesture from the OS Back edge does nothing here.
    let gesture = null, gesturesAttached = false;
    const interactive = 'a,button,input,select,textarea,label,[contenteditable],'+
      '[role="slider"],[class*="carousel"],[class*="Carousel"],'+
      '[class*="slider"],[class*="Slider"],.xt-grid,.xt-card';
    function isExcludedTouch(target) {
      const element = target?.nodeType === 1 ? target : target?.parentElement;
      if (!element || element.closest?.(interactive)) return true;
      for (let node = element; node && node !== document.body; node = node.parentElement) {
        if (node.scrollWidth <= node.clientWidth + 2) continue;
        const overflow = window.getComputedStyle?.(node).overflowX;
        if (overflow === 'auto' || overflow === 'scroll') return true;
      }
      return false;
    }
    const mobileMedia = window.matchMedia?.('(max-width: 850px)');
    function isMobileCategory() {
      const path = window.location.pathname.replace(/\/$/, '');
      return root.isConnected !== false &&
        path === (category === 'sealed' ? '/newsealed-vinyl' : '/used-vinyl') &&
        mobileMedia?.matches === true && !panel.hidden;
    }
    function touchFrom(list, id) {
      return Array.from(list || []).find(touch => touch.identifier === id);
    }
    function cancelGesture() {
      if (!gesture) return;
      gesture = null;
      document.removeEventListener('touchmove', moveGesture);
      document.removeEventListener('touchend', endGesture);
      document.removeEventListener('touchcancel', cancelGesture);
    }
    function beginGesture(event, direction) {
      syncVisibility();
      if (!isMobileCategory() || event.touches?.length !== 1 || gesture ||
          isExcludedTouch(event.target)) return;
      const touch = event.touches[0];
      if (direction === 'open') {
        if (panel.classList.contains('xt-open') || touch.clientX < SWIPE.edgeMin ||
            touch.clientX > SWIPE.edgeMax) return;
      } else if (!panel.classList.contains('xt-open') ||
                 !panel.contains?.(event.target)) return;
      gesture = { direction, id: touch.identifier, x: touch.clientX,
        y: touch.clientY, horizontal: false };
      document.addEventListener('touchmove', moveGesture, { passive: false });
      document.addEventListener('touchend', endGesture, { passive: true });
      document.addEventListener('touchcancel', cancelGesture, { passive: true });
    }
    function moveGesture(event) {
      if (!gesture) return;
      if (!isMobileCategory() || event.touches?.length !== 1) { cancelGesture(); return; }
      const touch = touchFrom(event.touches, gesture.id);
      if (!touch) { cancelGesture(); return; }
      const dx = touch.clientX - gesture.x, dy = touch.clientY - gesture.y;
      const along = gesture.direction === 'open' ? dx : -dx;
      if (Math.abs(dy) > SWIPE.vertical || along < -SWIPE.intent) {
        cancelGesture(); return;
      }
      // A browser-owned gesture can arrive as non-cancelable. Do not open the
      // drawer unless this page has actually claimed the horizontal motion.
      if (event.cancelable && along >= SWIPE.intent &&
          along >= SWIPE.ratio * Math.abs(dy)) gesture.horizontal = true;
      if (gesture.horizontal && event.cancelable) event.preventDefault();
    }
    function endGesture(event) {
      if (!gesture) return;
      const current = gesture;
      const touch = touchFrom(event.changedTouches, current.id);
      cancelGesture();
      if (!touch || event.touches?.length || !isMobileCategory()) return;
      const dx = touch.clientX - current.x, dy = touch.clientY - current.y;
      const along = current.direction === 'open' ? dx : -dx;
      if (!current.horizontal || along < SWIPE.distance ||
          Math.abs(dy) > SWIPE.vertical || along < SWIPE.ratio * Math.abs(dy)) return;
      if (current.direction === 'open') openPanel(); else closePanel();
    }
    const openTouch = event => beginGesture(event, 'open');
    const closeTouch = event => beginGesture(event, 'close');
    function syncVisibility() {
      // Another script can alter a class without using our close control.
      // Release the body lock even when the drawer already looks closed.
      if (previousBodyOverflow !== null && !panel.classList.contains('xt-open')) {
        closePanel(false); return;
      }
      if (isMobileCategory()) return;
      cancelGesture();
      closePanel(false); // route, resize or orientation changed while open
    }
    function onPageHide() { cancelGesture(); closePanel(false); }
    function attachGestures() {
      if (gesturesAttached) return;
      document.addEventListener('touchstart', openTouch, { capture: true, passive: true });
      panel.addEventListener('touchstart', closeTouch, { passive: true });
      window.addEventListener?.('resize', syncVisibility, { passive: true });
      window.addEventListener?.('popstate', syncVisibility, { passive: true });
      window.addEventListener?.('pagehide', onPageHide, { passive: true });
      mobileMedia?.addEventListener?.('change', syncVisibility);
      gesturesAttached = true;
    }
    function detachGestures() {
      if (!gesturesAttached) return;
      cancelGesture();
      document.removeEventListener('touchstart', openTouch, true);
      panel.removeEventListener('touchstart', closeTouch);
      window.removeEventListener?.('resize', syncVisibility);
      window.removeEventListener?.('popstate', syncVisibility);
      window.removeEventListener?.('pagehide', onPageHide);
      mobileMedia?.removeEventListener?.('change', syncVisibility);
      closePanel(false);
      gesturesAttached = false;
    }
    attachGestures();
    function renderFacetOptions(latest) {
      const focused = fields.contains?.(document.activeElement)
        ? document.activeElement?.getAttribute('data-xt-facet') : null;
      const next = {};
      for (const [name, definition] of Object.entries(FACETS)) {
        const options = [...(latest[name]?.options || [])];
        const selected = state.facets[name];
        // Keep an active refinement removable even when CG omits it from the
        // current option set (for example, after combining two refinements).
        if (selected && !options.some(option => option.value === selected)) {
          const previous = state.facetConfig[name]?.options.find(option => option.value === selected);
          options.unshift(previous || { value: selected, label: selected });
        }
        next[name] = { ...definition, options };
      }
      state.facetConfig = next;
      const visible = Object.entries(next).filter(([, facet]) => facet.options.length);
      fields.innerHTML = visible.map(([name, facet]) => `<div class="xt-filter-row">
        <label for="xt-facet-${name}">${escapeHTML(facet.label)}</label>
        <select class="xt-facet-select" id="xt-facet-${name}" data-xt-facet="${name}">
          <option value="">${escapeHTML(facet.allLabel)}</option>
          ${facet.options.map(option => `<option value="${escapeHTML(option.value)}"${state.facets[name] === option.value ? ' selected' : ''}>${escapeHTML(option.label)}</option>`).join('')}
        </select></div>`).join('');
      if (!visible.length && panel.classList.contains('xt-open')) closePanel();
      panel.hidden = !visible.length; openButton.hidden = !visible.length;
      $('.xt-layout').classList[visible.length ? 'remove' : 'add']('xt-no-facets');
      clear.hidden = !Object.values(state.facets).some(Boolean);
      if (focused && visible.some(([name]) => name === focused)) {
        fields.querySelector(`[data-xt-facet="${focused}"]`)?.focus();
      }
    }
    async function refreshFacetOptions() {
      state.facetGeneration++;
      state.facetActive?.abort();
      const generation = state.facetGeneration, active = new AbortController();
      state.facetActive = active;
      try {
        const latest = await fetchFacetOptions({ category, facets: state.facets },
          { transport, config: { categories: config.categories || CATEGORIES,
            facetConfig: state.facetConfig }, signal: active.signal });
        if (generation === state.facetGeneration) renderFacetOptions(latest);
      } catch {
        // Catalogue and native link remain available if metadata fails. A
        // previously loaded set of choices remains usable for a retry.
      } finally {
        if (generation === state.facetGeneration) state.facetActive = null;
      }
    }
    async function load() {
      if (state.busy || !state.hasMore) return;
      const generation = state.generation;
      state.busy = true; state.active = new AbortController();
      status.textContent = state.count ? 'Loading more records…' : 'Loading records…';
      more.hidden = true; more.textContent = 'Load more records'; message.textContent = '';
      try {
        const batchSeen = new Set(state.seen);
        const batch = await collectBatch({ category, page: state.nextPage, facets: state.facets,
          search: state.search, sort: state.sort }, { transport, config: { categories: config.categories || CATEGORIES,
          facetConfig: state.facetConfig, searchConfig, sortConfig }, signal: state.active.signal, seen: batchSeen });
        if (generation !== state.generation) return;
        state.seen = batchSeen;
        state.nextPage = batch.nextPage; state.hasMore = batch.hasMore;
        state.emptyBatches = batch.rows.length ? 0 : state.emptyBatches + 1;
        const stoppedBeforeEnd = state.emptyBatches >= 2 && batch.hasMore;
        if (state.emptyBatches >= 2) state.hasMore = false;
        if (batch.rows.length) {
          grid.insertAdjacentHTML('beforeend', batch.rows.map(cardHTML).join(''));
          state.count += batch.rows.length;
        }
        grid.hidden = !state.count;
        const filtered = Object.values(state.facets).some(Boolean) || Boolean(state.search.trim());
        // A successful response owns the visible grid, even when no pictured
        // records were found in this bounded batch.
        hideNativeCollection(true);
        status.textContent = state.count + ' records shown';
        if (!state.count) {
          if (filtered) {
            const description = state.hasMore || stoppedBeforeEnd
              ? 'No records with cover images loaded from these pages.'
              : 'No records with cover images matched these filters.';
            message.innerHTML = `<p>${description}</p>
              <button type="button" class="xt-empty-clear" data-xt-empty-clear>Clear filters</button>`;
          } else {
            message.textContent = 'No records with cover images loaded from these pages.';
          }
        } else if (state.emptyBatches >= 2) {
          message.textContent = 'No further records with cover images loaded from these pages.';
        }
        fallback.hidden = false;
        more.hidden = !state.hasMore;
      } catch (error) {
        if (generation !== state.generation) return;
        status.textContent = 'Catalogue temporarily unavailable';
        message.innerHTML = '<p class="xt-error">We could not load these records. Try again or use the standard catalogue link below.</p>';
        grid.hidden = true; hideNativeCollection(false);
        fallback.hidden = false; more.textContent = 'Try again'; more.hidden = false;
      } finally {
        if (generation === state.generation) { state.busy = false; state.active = null; }
      }
    }
    function restart() {
      state.generation++;
      state.active?.abort();
      state.busy = false; state.nextPage = 1; state.hasMore = true;
      state.seen = new Set(); state.count = 0; state.emptyBatches = 0; grid.replaceChildren();
      grid.hidden = false; hideNativeCollection(true);
      fallback.hidden = false;
      refreshFacetOptions(); load();
    }
    fields.addEventListener('change', event => {
      const name = event.target?.getAttribute('data-xt-facet');
      if (!Object.hasOwn(FACETS, name)) return;
      const value = event.target.value;
      if (value && !state.facetConfig[name]?.options.some(option => option.value === value)) return;
      if (value) state.facets[name] = value;
      else delete state.facets[name];
      clear.hidden = !Object.values(state.facets).some(Boolean);
      restart();
    });
    function clearFilters() {
      state.facets = {};
      state.search = '';
      if (searchInput) searchInput.value = '';
      renderFacetOptions(state.facetConfig);
      restart();
    }
    clear.addEventListener('click', clearFilters);
    message.addEventListener('click', event => {
      if (event.target?.closest?.('[data-xt-empty-clear]')) clearFilters();
    });
    const searchInput = $('[data-xt-search]');
    let debounce;
    searchInput?.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { state.search = searchInput.value.trim(); restart(); }, 250);
    });
    $('[data-xt-sort]')?.addEventListener('change', event => { state.sort = event.target.value; restart(); });
    more.addEventListener('click', load);
    openButton.addEventListener('click', openPanel);
    $('[data-xt-close]').addEventListener('click', closePanel);
    scrim.addEventListener('click', closePanel);
    app.addEventListener('keydown', event => {
      if (!panel.classList.contains('xt-open')) return;
      if (event.key === 'Escape') { closePanel(); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]')]
        .filter(node => !node.hidden);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    refreshFacetOptions(); load();
    return { reload: restart, version: VERSION, attachGestures, detachGestures, syncVisibility };
  }
  const instances = new WeakMap(), attachedRoots = new Set();
  function pruneDetached() {
    for (const root of attachedRoots) {
      if (root.isConnected === false) {
        instances.get(root)?.detachGestures();
        attachedRoots.delete(root);
      } else instances.get(root)?.syncVisibility();
    }
  }
  function mountAll() {
    pruneDetached();
    if (!CATEGORY_ROUTES.has(window.location.pathname.replace(/\/$/, ''))) return;
    const roots = [...document.querySelectorAll(ROOT_SELECTOR)];
    if (!roots.length) return;
    roots.forEach(root => {
      if (root.hasAttribute('data-xt-mounted')) {
        const instance = instances.get(root);
        if (instance) { instance.attachGestures(); attachedRoots.add(root); }
        return;
      }
      const instance = mount(root);
      if (instance) {
        root.setAttribute('data-xt-mounted', VERSION);
        instances.set(root, instance); attachedRoots.add(root);
      }
    });
  }
  let lifecycleStarted = false, lifecycleObserver = null;
  function start() {
    // Install the one lifecycle watcher even when the first page is Home.
    // Common Ground can navigate to an Article without re-evaluating this
    // theme script; mountAll itself still does nothing off the two routes.
    if (lifecycleStarted) { mountAll(); return lifecycleObserver; }
    lifecycleStarted = true;
    mountAll();
    window.addEventListener('pageshow', mountAll, { passive: true });
    window.addEventListener('popstate', mountAll, { passive: true });
    // CG can insert article blocks after the theme script runs or navigate
    // between pages without a full reload. Watch additions only; never
    // reprocess an already mounted browser.
    let scheduled = false;
    const observer = new MutationObserver(mutations => {
      pruneDetached();
      if (scheduled || !mutations.some(mutation => [...mutation.addedNodes].some(node =>
        node.nodeType === 1 && (node.matches?.(ROOT_SELECTOR) ||
          node.closest?.(ROOT_SELECTOR) || node.querySelector?.(ROOT_SELECTOR))))) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; mountAll(); });
    });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
    lifecycleObserver = observer;
    return observer;
  }
  return { VERSION, CATEGORY_ROUTES, CATEGORIES, FACETS, SEARCH, SORTS, QUERY, FACET_QUERY,
    buildVariables, parseFacetResponse, fetchFacetOptions, normalizeItem, parseResponse,
    fetchPage, collectBatch, safeProductPath, safeImageURL, mount, mountAll, start };
});
