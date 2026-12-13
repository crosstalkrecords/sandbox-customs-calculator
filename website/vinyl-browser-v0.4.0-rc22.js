/* Crosstalk Records • live vinyl catalogue and homepage arrivals.
 * Release IDs are ordered by the public stock cache. All offers, images,
 * titles and price data come from the shop. Checkout remains native. */
((host, factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.start, { once: true });
    else api.start();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const VERSION = '0.4.0-rc22';
  const ROOT_SELECTOR = '[data-xt-vinyl-browser]';
  const STYLE_ID = 'xt-vinyl-browser-style';
  // Browse routes only. Homepage collections are handled separately.
  const CATEGORY_ROUTES = new Set(['/newsealed-vinyl', '/used-vinyl']);
  const PAGE_SIZE = 24;
  const MAX_PAGES_PER_BATCH = 3;
  const FULL_PAGE_SIZE = 100; // Verified on this shop, 8 December 2026.
  const MAX_FULL_PAGES = 30; // Never label a partial scan as a complete sort.
  const FULL_SCAN_CONCURRENCY = 3;
  const FULL_CACHE_MS = 120000;
  // Only live inventory is used. The previous embedded seasonal snapshot is retired.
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
      fallback: '/catalogue' },
    used: { condition: 'secondhand', secondHand: true, label: 'used vinyl',
      fallback: '/catalogue' }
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
  // Search still needs a verified CG server-side mapping. There is no
  // misleading client-only search of the 24 currently loaded cards.
  const SEARCH = Object.freeze({ enabled: false, verified: false, field: null });
  // CG applies created order across server pages, but ignores artist/title
  // sort strings and its price order does not match eligible offer prices.
  // Complete sorts scan the full filtered category before showing any cards.
  const SORTS = Object.freeze({ enabled: true, verified: true, options: [
    { id: 'recent', label: 'Recently added', field: 'created', order: -1, verified: true },
    { id: 'oldest', label: 'Oldest added', field: 'created', order: 1, verified: true },
    { id: 'artist-az', label: 'Artist A–Z', mode: 'complete', key: 'artist', order: 1, verified: true },
    { id: 'artist-za', label: 'Artist Z–A', mode: 'complete', key: 'artist', order: -1, verified: true },
    { id: 'title-az', label: 'Title A–Z', mode: 'complete', key: 'title', order: 1, verified: true },
    { id: 'title-za', label: 'Title Z–A', mode: 'complete', key: 'title', order: -1, verified: true },
    { id: 'price-low', label: 'Price: low to high', mode: 'complete', key: 'price', order: 1, verified: true },
    { id: 'price-high', label: 'Price: high to low', mode: 'complete', key: 'price', order: -1, verified: true }
  ] });
  const STATE_PARAMS = Object.freeze({ sort: 'xt_sort', genre: 'xt_genre',
    format: 'xt_format', year: 'xt_year', country: 'xt_country',
    view: 'xt_view', shown: 'xt_shown' });

  function browseStateFromURL(href, facetConfig = {}) {
    const params = new URL(href, 'https://www.crosstalkrecords.com').searchParams;
    const candidate = params.get(STATE_PARAMS.sort);
    const state = { sort: SORTS.options.some(option => option.id === candidate && option.verified)
      ? candidate : 'recent', facets: {}, view: params.get(STATE_PARAMS.view) === 'list'
        ? 'list' : 'grid', shown: PAGE_SIZE };
    for (const name of Object.keys(FACETS)) {
      const value = params.get(STATE_PARAMS[name]);
      if (value && facetConfig[name]?.options?.some(option => option.value === value))
        state.facets[name] = value;
    }
    const shown = Number(params.get(STATE_PARAMS.shown));
    if (Number.isSafeInteger(shown) && shown >= PAGE_SIZE && shown <= 3000)
      state.shown = shown;
    return state;
  }
  function browseURL(href, { sort = 'recent', facets = {}, view = 'grid', shown = PAGE_SIZE }) {
    const url = new URL(href, 'https://www.crosstalkrecords.com');
    Object.values(STATE_PARAMS).forEach(param => url.searchParams.delete(param));
    if (SORTS.options.some(option => option.id === sort && option.verified) && sort !== 'recent')
      url.searchParams.set(STATE_PARAMS.sort, sort);
    for (const name of Object.keys(FACETS)) {
      const value = facets[name];
      if (typeof value === 'string' && value) url.searchParams.set(STATE_PARAMS[name], value);
    }
    if (view === 'list') url.searchParams.set(STATE_PARAMS.view, 'list');
    if (Number.isSafeInteger(shown) && shown > PAGE_SIZE && shown <= 3000)
      url.searchParams.set(STATE_PARAMS.shown, String(shown));
    return url.pathname + url.search + url.hash;
  }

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
      assertion(entry && Number.isInteger(entry.order) &&
        (entry.mode === 'complete' || typeof entry.field === 'string'), 'Unknown sort mapping');
      if (entry.mode !== 'complete') {
        pagination.sort = entry.field;
        pagination.order = entry.order;
      }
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
    // Keep eligible records with no verified cover as text-only product cards.
    const image = (Array.isArray(item.data?.images) ? item.data.images : [])
      .map(image => safeImageURL(image?.uri)).find(Boolean);
    const artist = (Array.isArray(item.data?.artists) ? item.data.artists : [])
      .map(a => a?.name).filter(Boolean).join(', ') || 'Various';
    return {
      id: String(item.id), path, artist, title: String(item.data?.title || 'Untitled'),
      image: image || null, price: eligible[0].prices.sale,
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
      hasMore: result.pagination.hasMore, rawCount: result.items.length,
      rawIds: result.items.map(item => String(item?.id)) };
  }
  async function fetchPage({ category, page, facets = {}, search = '', sort = '' },
    { transport, config, signal, pageSize = PAGE_SIZE } = {}) {
    assertion(typeof transport === 'function', 'Transport missing');
    assertion(Number.isInteger(pageSize) && pageSize > 0 && pageSize <= FULL_PAGE_SIZE,
      'Invalid page size');
    const variables = buildVariables({ category, page, facets, search, sort }, config);
    variables.pagination.limit = pageSize;
    return parseResponse(await transport({ query: QUERY, variables, signal }), category, config);
  }
  async function collectFullCategory({ category, facets = {}, search = '' },
    { transport, config, signal, onProgress = () => {} } = {}) {
    const rows = [], rawIds = new Set(), eligibleIds = new Set();
    for (let first = 1; first <= MAX_FULL_PAGES; first += FULL_SCAN_CONCURRENCY) {
      if (signal?.aborted) throw new Error('Aborted');
      const pages = Array.from({ length: Math.min(FULL_SCAN_CONCURRENCY, MAX_FULL_PAGES - first + 1) },
        (_, index) => first + index);
      const batch = await Promise.allSettled(pages.map(page => fetchPage(
        { category, page, facets, search }, { transport, config, signal, pageSize: FULL_PAGE_SIZE })));
      for (let index = 0; index < pages.length; index++) {
        if (signal?.aborted) throw new Error('Aborted');
        const response = batch[index];
        if (response.status === 'rejected') throw response.reason;
        const result = response.value, page = pages[index];
        // Validate in page order. A shifting catalogue can repeat a page or
        // item; a partial scan must never claim global ordering.
        assertion(result.rawCount > 0 || !result.hasMore, 'Incomplete inventory page');
        for (const id of result.rawIds) {
          assertion(id && id !== 'undefined' && !rawIds.has(id), 'Inventory changed during sort');
          rawIds.add(id);
        }
        for (const row of result.rows) {
          assertion(!eligibleIds.has(row.id), 'Inventory changed during sort');
          eligibleIds.add(row.id); rows.push(row);
        }
        onProgress({ page, rawCount: rawIds.size, eligibleCount: rows.length });
        if (!result.hasMore) return rows;
      }
    }
    throw new Error('Catalogue exceeds complete-sort limit');
  }
  const collator = new Intl.Collator('en-AU', { sensitivity: 'base', numeric: true });
  function sortFullRows(rows, sort) {
    const entry = SORTS.options.find(option => option.id === sort && option.mode === 'complete');
    assertion(entry, 'Unknown complete sort');
    return [...rows].sort((a, b) => {
      const left = a[entry.key], right = b[entry.key];
      const primary = entry.key === 'price' ? left - right : collator.compare(left, right);
      return primary * entry.order || collator.compare(a.artist, b.artist) ||
        collator.compare(a.title, b.title) || collator.compare(a.id, b.id);
    });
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
    ${ROOT_SELECTOR} .xt-layout{display:block}
    ${ROOT_SELECTOR} .xt-facets{display:none;border:1px solid #d8d3dd;border-radius:12px;background:#faf9f7;padding:18px;margin:0 0 22px}
    ${ROOT_SELECTOR} .xt-facets.xt-inline-open{display:block}
    ${ROOT_SELECTOR} .xt-facets h3{font-size:20px;margin:0 0 12px}
    ${ROOT_SELECTOR} [data-xt-facet-fields]{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 16px}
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
    ${ROOT_SELECTOR} .xt-tools{display:flex;gap:12px;align-items:center;margin:0 0 10px;font-size:14px}
    ${ROOT_SELECTOR} .xt-order{color:#57515d;font-size:13px}
    ${ROOT_SELECTOR} .xt-view-controls{display:flex;gap:2px;margin-left:auto;border:1px solid #d8d3dd;border-radius:8px;padding:2px}
    ${ROOT_SELECTOR} .xt-view-controls button{min-height:44px;min-width:48px;border:0;border-radius:5px;background:transparent;color:#29213d;padding:6px 10px}
    ${ROOT_SELECTOR} .xt-view-controls button[aria-pressed="true"]{background:#29213d;color:#fff}
    ${ROOT_SELECTOR} .xt-filter-count{display:inline-block;min-width:20px;margin-left:6px;border-radius:12px;background:#fff;color:#29213d;font-size:12px;line-height:20px;text-align:center}
    ${ROOT_SELECTOR} .xt-chips{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
    ${ROOT_SELECTOR} .xt-chips button{min-height:44px;border:1px solid #d8d3dd;border-radius:22px;background:#fff;color:#29213d;padding:5px 11px;font-size:13px}
    ${ROOT_SELECTOR} .xt-chips [data-xt-clear-chip]{border-color:transparent;text-decoration:underline;text-underline-offset:3px}
    ${ROOT_SELECTOR} [data-xt-status]{display:block;margin:0 0 16px;color:#57515d;font-size:13px}
    ${ROOT_SELECTOR} .xt-stock-note{margin:-9px 0 15px;color:#675b54;font-size:12px}
    ${ROOT_SELECTOR} .xt-stock-update{min-height:36px;margin:-7px 0 16px;border:1px solid #29213d;border-radius:5px;background:#fff;color:#29213d;padding:5px 11px;font-size:12px;font-weight:700}
    ${ROOT_SELECTOR} .xt-tools select{min-height:44px;border:1px solid #bdb7c4;border-radius:8px;padding:7px}
    ${ROOT_SELECTOR} .xt-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:26px 14px}
    ${ROOT_SELECTOR} .xt-grid.xt-updating{opacity:.32;filter:grayscale(.4);pointer-events:none;user-select:none}
    ${ROOT_SELECTOR} .xt-card{min-width:0}
    ${ROOT_SELECTOR} .xt-card a{display:block;color:inherit;text-decoration:none}
    ${ROOT_SELECTOR} .xt-card a:hover .xt-title{text-decoration:underline}
    ${ROOT_SELECTOR} .xt-cover{width:100%;aspect-ratio:1;object-fit:cover;border-radius:9px;background:#eae7ec}
    ${ROOT_SELECTOR} .xt-cover-missing{display:flex;align-items:center;justify-content:center;padding:12px;background:#f1efec;color:#6c6761;overflow:hidden}
    ${ROOT_SELECTOR} .xt-cover-missing small{font:600 10px/1.4 Arial,sans-serif;text-transform:uppercase;letter-spacing:.12em;text-align:center}
    ${ROOT_SELECTOR} .xt-cover-missing strong,${ROOT_SELECTOR} .xt-cover-missing span{display:none}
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
    ${ROOT_SELECTOR} .xt-more,${ROOT_SELECTOR} .xt-filter-toggle{min-height:44px;border:1px solid #29213d;border-radius:8px;background:#29213d;color:white;padding:9px 16px;font-weight:700}
    ${ROOT_SELECTOR} .xt-filter-toggle{touch-action:pan-y;user-select:none;-webkit-user-select:none}
    ${ROOT_SELECTOR} .xt-filter-toggle .xt-drag-cue{display:none;margin-left:12px;font-size:19px;line-height:0;vertical-align:-1px}
    ${ROOT_SELECTOR} .xt-edge-grip{display:none}
    ${ROOT_SELECTOR} .xt-more{display:block;margin:30px auto 0}
    ${ROOT_SELECTOR} .xt-close{display:none}
    ${ROOT_SELECTOR} .xt-scrim{display:none}
    ${ROOT_SELECTOR} .xt-grid.xt-list{grid-template-columns:1fr;gap:0}
    ${ROOT_SELECTOR} .xt-grid.xt-list .xt-card a{display:grid;grid-template-columns:96px minmax(0,1fr);grid-template-rows:auto auto 1fr;gap:0 14px;padding:12px 0;border-bottom:1px solid #e0dce3}
    ${ROOT_SELECTOR} .xt-grid.xt-list .xt-cover{grid-column:1;grid-row:1 / span 3;width:96px;height:96px}
    ${ROOT_SELECTOR} .xt-grid.xt-list .xt-card-meta{grid-column:2;grid-row:3;justify-content:start;gap:16px}
    ${ROOT_SELECTOR} .xt-grid.xt-list .xt-artist{grid-column:2;grid-row:1;margin:0}
    ${ROOT_SELECTOR} .xt-grid.xt-list .xt-title{grid-column:2;grid-row:2}
    ${ROOT_SELECTOR} .xt-grid.xt-list .xt-card.xt-no-image .xt-artist,${ROOT_SELECTOR} .xt-grid.xt-list .xt-card.xt-no-image .xt-title{display:block}
    ${ROOT_SELECTOR} .xt-grid.xt-list .xt-cover-missing strong,${ROOT_SELECTOR} .xt-grid.xt-list .xt-cover-missing span{display:none}
    @media(max-width:850px){
      ${ROOT_SELECTOR} .xt-close{display:inline-block}
      ${ROOT_SELECTOR} .xt-filter-toggle .xt-drag-cue{display:inline-block}
      ${ROOT_SELECTOR} .xt-edge-grip:not([hidden]){display:flex;align-items:center;justify-content:flex-start;position:fixed;z-index:1000000;top:55%;left:16px;width:44px;height:64px;margin:0;padding:0;border:0;background:transparent;touch-action:pan-y;user-select:none;-webkit-user-select:none}
      ${ROOT_SELECTOR} .xt-edge-grip span{display:flex;align-items:center;justify-content:center;width:22px;height:52px;border-radius:0 10px 10px 0;background:#29213d;color:#fff;font-size:23px;box-shadow:1px 1px 5px #29213d33}
      ${ROOT_SELECTOR} [data-xt-facet-fields]{display:block}
      ${ROOT_SELECTOR} .xt-facets,${ROOT_SELECTOR} .xt-facets.xt-inline-open{display:block;position:fixed;z-index:1000002;top:0;left:0;bottom:0;width:min(340px,88vw);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;margin:0;border:0;border-radius:0;padding:20px;background:#faf9f7;transform:translateX(-110%);visibility:hidden;transition:transform .2s}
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
      ${ROOT_SELECTOR} .xt-tools{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:7px;margin-bottom:12px}
      ${ROOT_SELECTOR} .xt-filter-toggle{padding:8px 10px}
      ${ROOT_SELECTOR} .xt-filter-toggle .xt-drag-cue{display:none}
      ${ROOT_SELECTOR} .xt-tools label{min-width:0;font-size:0}
      ${ROOT_SELECTOR} .xt-tools select{min-width:0;width:100%;font-size:13px}
      ${ROOT_SELECTOR} .xt-order{font-size:12px}
      ${ROOT_SELECTOR} .xt-view-controls{margin-left:0}
      ${ROOT_SELECTOR} .xt-view-controls button{min-width:38px!important;padding:6px!important}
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
      : '<span class="xt-cover xt-cover-missing" aria-hidden="true"><small>No image</small></span>';
    const price = 'A$' + new Intl.NumberFormat('en-AU', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }).format(row.price);
    return `<article class="xt-card${row.image ? '' : ' xt-no-image'}"><a href="${escapeHTML(row.path)}">${image}
      <div class="xt-card-meta"><span class="xt-price">${row.offerCount > 1 ? 'From ' : ''}${escapeHTML(price)}</span>
      ${row.preOrder ? '<span class="xt-condition">Pre-order</span>' : ''}</div>
      <p class="xt-artist">${escapeHTML(row.artist)}</p><p class="xt-title">${escapeHTML(row.title)}</p></a></article>`;
  }
  // One short-lived ranking for both shelves. Never accept prices, product URLs
  // or images from the cache. Every displayed offer must still be on the shop.
  const ARRIVAL_URL='https://stock-snapshot-api-production.up.railway.app/arrivals-v1.json';
  const ARRIVAL_QUERY=`query CrosstalkArrivalItems($ids: [ID]!) {
    items(ids:$ids) {
      id uri type isForbiddenForSale
      data { title genres artists { name join id } images { uri } formats { name descriptions } }
      listings { id secondHand preOrder available prices { sale } stock { quantity } }
    }
  }`;
  let cachedArrival, loadingArrival;
  function verifyArrivalIndex(data,now=Date.now()) {
    assertion(data?.schema===1 && Number.isSafeInteger(data.at) && data.at<=now+60000 &&
      data.at>=now-1800000,'Expired arrival index');
    for(const k of ['used','sealed']) {
      const ids=data[k];
      assertion(Array.isArray(ids) && ids.length>=(k==='used'?400:200) && ids.length<=3200 &&
        ids.every(id=>typeof id==='string'&&/^\d{1,17}$/.test(id)) && new Set(ids).size===ids.length,'Bad arrival index');
    }
    return {at:data.at,used:data.used,sealed:data.sealed};
  }
  function arrivalFeed() {
    if(cachedArrival && Date.now()-cachedArrival.read<60000 && Date.now()-cachedArrival.feed.at<1800000)
      return Promise.resolve(cachedArrival.feed);
    if(!loadingArrival) loadingArrival=(async()=>{
      const abort=new AbortController(), timeout=setTimeout(()=>abort.abort(),3000);
      try{
        const res=await fetch(ARRIVAL_URL,{credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal});
        assertion(res.ok,'Arrival index offline');
        const feed=verifyArrivalIndex(await res.json());
        cachedArrival={read:Date.now(),feed};return feed;
      }finally{clearTimeout(timeout)}
    })().finally(()=>{loadingArrival=null});
    return loadingArrival;
  }
  function nowOnSale(l) {
    if(!l||l.preOrder) return false;
    const stamp=String(l.available||'');
    const ms=/^\d{10,13}$/.test(stamp)?Number(stamp)*(stamp.length===10?1000:1):Date.parse(stamp);
    return !Number.isFinite(ms)||ms<=Date.now();
  }
  async function liveArrivals(category,ids,signal,transport=sameOriginTransport) {
    assertion(ids.length>0 && ids.length<=30 && !signal?.aborted,'Arrival request out of range');
    const args={variables:{ids},signal};
    let body=await transport({...args,query:ARRIVAL_QUERY});
    // The artist link is optional on older catalogue API revisions.
    if(body?.errors?.some(e=>/Cannot query field "id" on type .*artist/i.test(e.message))&&!signal?.aborted)
      body=await transport({...args,query:ARRIVAL_QUERY.replace('name join id','name join')});
    assertion(!signal?.aborted&&!body?.errors?.length&&Array.isArray(body?.data?.items),'Missing current offers');
    const byId=new Map();
    for(const item of body.data.items) {
      if(!item||!ids.includes(String(item.id))||!Array.isArray(item.listings))continue;
      const row=normalizeItem({...item,listings:item.listings.filter(nowOnSale)},category);
      if(!row)continue;
      if(item.data.artists?.length===1) row.artistId=item.data.artists[0].id;
      row.formatDescriptions=item.data.formats.find(f=>f.name==='Vinyl')?.descriptions;
      byId.set(row.id,row);
    }
    return ids.map(id=>byId.get(id)).filter(Boolean);
  }
  function byArrival(rows,ids) {
    const rank=new Map(ids.map((id,i)=>[id,i]));
    return rows.filter(r=>rank.has(r.id)).sort((a,b)=>rank.get(a.id)-rank.get(b.id));
  }
  async function arrivalBatch(cursor,category,signal,transport,seen) {
    let pos=cursor.pos, rows=[];
    for(let step=0;step<3 && pos<cursor.ids.length && rows.length<PAGE_SIZE;step++){
      const ids=cursor.ids.slice(pos,pos+PAGE_SIZE-rows.length);
      const items=await liveArrivals(category,ids,signal,transport);
      pos+=ids.length;
      for(const row of items) if(!seen.has(row.id)){rows.push(row);seen.add(row.id)}
    }
    return {rows,hasMore:pos<cursor.ids.length,nextPage:null,pos};
  }

  // Only the two homepage arrivals lists share the browse order. Preserve
  // the native heading, See more, scroll container and working native cards.
  const homeRoutes = new Map([
    ['/used-vinyl', 'used'], ['/collection/2/new-arrivals-used', 'used'],
    ['/newsealed-vinyl', 'sealed'], ['/collection/14/new-arrivals-sealed', 'sealed']
  ]);
  const homeStates = new Map();
  function homeCategory(list) {
    if (location.pathname !== '/' || !list.isConnected) return;
    const link = list.closest('#article.homepage .block.collection')?.querySelector('.header a.title[href]');
    if (link && link.origin === location.origin) return homeRoutes.get(link.pathname.replace(/\/$/, ''));
  }
  function homeTile(row, original, template) {
    const price = (row.offerCount > 1 ? 'From ' : '') + 'A$' +
      row.price.toLocaleString('en-AU', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    const art = original?.querySelector('a.artwork');
    if (art?.origin === location.origin && art.pathname === row.path &&
        original.querySelector('.title a')?.pathname === row.path &&
        original.querySelector('.priceAndActions .price')?.textContent.trim() === price &&
        original.querySelector('.title')?.textContent.trim() === row.title &&
        original.querySelector('.artists')?.textContent.trim() === row.artist &&
        art.querySelector('img')?.src === row.image) return original;
    // New cards do not inherit another release's event handlers or play controls.
    const add = (parent, tag, cls, text) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text) el.textContent = text;
      parent.append(el);
      return el;
    };
    const tile = document.createElement('div');
    tile.className = template.className;
    Object.assign(tile.dataset, {testid:'item-tile', itemType:'releaseItem', format:'Vinyl'});
    if (Array.isArray(row.formatDescriptions))
      tile.dataset.formatDescriptions = row.formatDescriptions.join(', ');
    const cover = add(tile, 'a', template.querySelector('a.artwork')?.className || 'artwork');
    cover.href = row.path;
    const label = row.artist + ' — ' + row.title;
    cover.setAttribute('aria-label', label);
    const fallback = () => {
      cover.replaceChildren();
      const note = add(cover, 'span', '', 'No image');
      note.style.cssText = 'display:grid;place-items:center;aspect-ratio:1;background:#f2f0eb;color:#625e5a;font-size:12px';
    };
    if (row.image) {
      const image = add(cover, 'img');
      image.alt = label; image.title = label;
      image.loading = 'lazy'; image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      image.width = image.height = 700;
      image.style.cssText = 'display:block;width:100%;height:auto;aspect-ratio:1;object-fit:contain';
      image.addEventListener('error', fallback, {once:true});
      image.src = row.image;
    } else fallback();
    const action = add(tile, 'div', template.querySelector('.priceAndActions')?.className || 'priceAndActions');
    add(add(action, 'p', 'price'), 'span', 'price', price);
    const by = add(add(tile, 'p', 'artists'), 'span');
    const artist = add(by, 'a', '', row.artist);
    artist.href = /^\d+$/.test(row.artistId) ? '/catalogue?artists=' + row.artistId + '&stock=all' : row.path;
    add(add(tile, 'p', 'title'), 'a', '', row.title).href = row.path;
    return tile;
  }
  function sameHomeTiles(list, tiles) {
    return list.childElementCount === tiles.length && tiles.every((t, i) => list.children[i] === t);
  }
  async function renderHome(state, feed) {
    const {list, category, original, controller} = state;
    try {
      const ids = (await feed)[category].slice(0, PAGE_SIZE);
      if (controller.signal.aborted || ids.length < 12) return;
      const rows = (await liveArrivals(category, ids, controller.signal)).slice(0, 12);
      if (controller.signal.aborted || homeCategory(list) !== category ||
          !sameHomeTiles(list, original) || rows.length !== 12 ||
          new Set(rows.map(r => r.id)).size !== 12 || rows.some(r =>
            !ids.includes(r.id) || safeProductPath(r.path, r.id) !== r.path ||
            !Number.isFinite(r.price) || (r.image && !safeImageURL(r.image)) ||
            r.condition !== (category === 'used' ? 'Used' : 'New'))) return;
      const byPath = new Map(original.map(t => [t.querySelector('a.artwork')?.pathname, t]));
      const tiles = rows.map(row => homeTile(row, byPath.get(row.path), original[0]));
      if (!sameHomeTiles(list, tiles)) {
        state.tiles = tiles;
        list.replaceChildren(...tiles);
      }
      list.dataset.xtArrivals = category;
    } catch { /* Native collection remains usable on feed or live-stock failure. */ }
  }
  function refreshHome() {
    for (const [list, state] of homeStates) {
      if (homeCategory(list) === state.category && sameHomeTiles(list, state.tiles || state.original)) continue;
      state.controller.abort();
      if (state.tiles && sameHomeTiles(list, state.tiles)) list.replaceChildren(...state.original);
      delete list.dataset.xtArrivals;
      homeStates.delete(list);
    }
    if (location.pathname !== '/') return;
    let feed;
    for (const list of document.querySelectorAll('#article.homepage .block.collection .entries')) {
      if (homeStates.has(list)) continue;
      const category = homeCategory(list);
      if (!category || list.childElementCount !== 12) continue;
      const original = Array.from(list.children);
      if (!original.every(t => t.matches('.tile.releaseItem') && t.querySelector('a.artwork'))) continue;
      const state = {list, category, original, controller: new AbortController()};
      homeStates.set(list, state);
      feed ||= Promise.resolve().then(() => arrivalFeed());
      void renderHome(state, feed);
    }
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
    app.innerHTML = `<div class="xt-heading"><h2>Available records</h2></div>
      <div class="xt-layout"><button type="button" class="xt-edge-grip" data-xt-grip aria-controls="xt-filters-${category}" aria-label="Open record filters" hidden><span aria-hidden="true">›</span></button><div class="xt-scrim" data-xt-scrim></div><div class="xt-results">
        <form class="xt-site-search" action="/search" method="get">
          <label>Search all records
            <input type="search" name="term" maxlength="100" required placeholder="Artist or record title">
          </label><button type="submit">Search</button>
        </form>
        ${searchConfig.enabled && searchConfig.verified && searchConfig.field ? '<label>Search the catalogue <input class="xt-search" type="search" data-xt-search placeholder="Artist or record title"></label>' : ''}
        <div class="xt-tools"><button type="button" class="xt-filter-toggle" data-xt-open aria-controls="xt-filters-${category}" aria-expanded="false" aria-label="Filters">Filters<span class="xt-filter-count" data-xt-filter-count hidden></span><span class="xt-drag-cue" aria-hidden="true">→</span></button>
          ${sortConfig.enabled && sortConfig.verified ? `<label>Sort <select data-xt-sort>
            ${sortConfig.options.filter(option => option.verified).map(option => `<option value="${escapeHTML(option.id)}">${escapeHTML(option.label)}</option>`).join('')}</select></label>` : ''}
          ${sortConfig.enabled && sortConfig.verified ? '' : '<span class="xt-order">Recently added</span>'}
          <div class="xt-view-controls" role="group" aria-label="Record view">
            <button type="button" data-xt-view="grid" aria-label="Grid view" aria-pressed="true">Grid</button>
            <button type="button" data-xt-view="list" aria-label="List view" aria-pressed="false">List</button>
          </div></div>
        <aside class="xt-facets" data-xt-facets id="xt-filters-${category}" aria-label="Record filters"><button type="button" class="xt-close" data-xt-close aria-label="Close filters">×</button><h3>Filters</h3>
          <button type="button" data-xt-clear>Clear filters</button><div data-xt-facet-fields></div>
        </aside>
        <div class="xt-chips" data-xt-chips aria-label="Active filters" hidden></div>
        <span data-xt-status role="status" aria-live="polite">Loading records…</span>
        <p class="xt-stock-note" data-xt-stock-note hidden></p><button type="button" class="xt-stock-update" data-xt-stock-update hidden>Show updated stock</button>
        <div class="xt-message" data-xt-message></div><div class="xt-grid" data-xt-grid></div>
        <button type="button" class="xt-more" data-xt-more hidden>Load more records</button>
      </div></div>`;
    root.appendChild(app);
    // Keep the validated native route available if the live query fails, and
    // on the no-script Article. A successful custom grid hides this link.
    fallbackAnchor.textContent = 'Browse the full catalogue';
    fallback.replaceChildren(fallbackAnchor);
    fallback.classList.add('xt-native-fallback');
    root.appendChild(fallback);
    fallback.hidden = true;
    const $ = selector => app.querySelector(selector);
    const grid = $('[data-xt-grid]'), status = $('[data-xt-status]');
    const stockNote = $('[data-xt-stock-note]'), stockUpdate = $('[data-xt-stock-update]');
    const message = $('[data-xt-message]'), more = $('[data-xt-more]');
    const scrim = $('[data-xt-scrim]'), panel = $('[data-xt-facets]'), openButton = $('[data-xt-open]');
    const edgeGrip = $('[data-xt-grip]');
    const fields = $('[data-xt-facet-fields]'), clear = $('[data-xt-clear]');
    const chips = $('[data-xt-chips]'), filterCount = $('[data-xt-filter-count]');
    const gridView = $('[data-xt-view="grid"]'), listView = $('[data-xt-view="list"]');
    const nativeCollection = nativeCollectionFor(root);
    // A CDN URL can become unavailable after the API returns it. Replace only
    // that card's failed image; its verified product link and offer stay put.
    grid.addEventListener('error', event => {
      const image = event.target;
      if (!image?.matches?.('img.xt-cover')) return;
      const card = image.closest('.xt-card');
      if (!card || !grid.contains(card)) return;
      const tile = document.createElement('span');
      tile.className = 'xt-cover xt-cover-missing';
      const label = document.createElement('small');
      label.textContent = 'No image';
      tile.setAttribute('aria-hidden', 'true');
      tile.append(label);
      image.replaceWith(tile);
      card.classList.add('xt-no-image');
    }, true);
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
    panel.hidden = true; openButton.hidden = true; edgeGrip.hidden = true; clear.hidden = true;
    $('.xt-layout').classList.add('xt-no-facets');
    let staleGrid = false;
    let state = { facets: {}, search: '', sort: 'recent', nextPage: 1, hasMore: true, fullRows: null,
      facetConfig: {}, facetGeneration: 0, facetActive: null,
      seen: new Set(), count: 0, generation: 0, busy: false, active: null,
      view: 'grid', targetShown: PAGE_SIZE, arrivalCursor: null, plain: false };
    const fullCache = new Map();
    let previousBodyOverflow = null, routeGuardTimer = null;
    let baseFacetConfig = {}, ready = false;
    let lastURL = window.location.pathname + window.location.search + window.location.hash;
    function persist(mode = 'push', shown = state.count) {
      if (!isCategoryPage()) return;
      const next = browseURL(window.location.href, { sort: state.sort,
        facets: state.facets, view: state.view, shown });
      const current = window.location.pathname + window.location.search + window.location.hash;
      if (next !== current) window.history[mode === 'replace' ? 'replaceState' : 'pushState'](
        window.history.state, '', next);
      lastURL = next;
    }
    function closePanel(restoreFocus = true) {
      if (routeGuardTimer !== null) {
        clearInterval(routeGuardTimer); routeGuardTimer = null;
      }
      const wasOpen = panel.classList.contains('xt-open') || panel.classList.contains('xt-inline-open');
      panel.classList.remove('xt-open'); panel.classList.remove('xt-inline-open');
      scrim.classList.remove('xt-open');
      edgeGrip.hidden = panel.hidden || !isCategoryPage();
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
      edgeGrip.hidden = true;
      panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
      openButton.setAttribute('aria-expanded', 'true');
      $('[data-xt-close]').focus({ preventScroll: true });
      // CG may use same-document navigation without popstate or a fresh DOM.
      // Check only while this drawer is open so its body lock cannot outlive
      // the category route, even in that navigation mode.
      if (routeGuardTimer !== null) clearInterval(routeGuardTimer);
      routeGuardTimer = setInterval(syncVisibility, 300);
    }
    function isCategoryPage() {
      return root.isConnected !== false &&
        window.location.pathname.replace(/\/$/, '') ===
          (category === 'sealed' ? '/newsealed-vinyl' : '/used-vinyl');
    }
    function toggleFilters() {
      if (!isCategoryPage() || panel.hidden) return;
      if (mobileMedia?.matches) { openPanel(); return; }
      if (panel.classList.contains('xt-inline-open')) { closePanel(); return; }
      panel.classList.add('xt-inline-open');
      openButton.setAttribute('aria-expanded', 'true');
    }
    // Android can reserve the viewport edge for Back. Dragging the visible
    // Filters button provides an in-page swipe target; tapping it still works.
    // The document listener remains an optional edge shortcut, and the panel
    // listener handles swiping it away.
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
      return isCategoryPage() && mobileMedia?.matches === true && !panel.hidden;
    }
    function touchFrom(list, id) {
      return Array.from(list || []).find(touch => touch.identifier === id);
    }
    let handlePointer = null, panelPointer = null;
    let suppressClick = false, suppressClickTimer = null;
    function clearHandlePointer() {
      if (!handlePointer) return;
      try { handlePointer.source.releasePointerCapture?.(handlePointer.id); } catch {}
      handlePointer = null;
    }
    function suppressPointerClick() {
      suppressClick = true;
      clearTimeout(suppressClickTimer);
      suppressClickTimer = setTimeout(() => { suppressClick = false; suppressClickTimer = null; }, 450);
    }
    function beginHandlePointer(event, source = openButton) {
      if (event.pointerType === 'touch' && event.isPrimary === false) {
        clearHandlePointer(); return;
      }
      if (event.pointerType !== 'touch' ||
          !isMobileCategory() || panel.classList.contains('xt-open')) return;
      clearHandlePointer();
      handlePointer = { id: event.pointerId, source, x: event.clientX, y: event.clientY,
        horizontal: false };
      try { source.setPointerCapture?.(event.pointerId); } catch {}
    }
    function moveHandlePointer(event) {
      if (!handlePointer || event.pointerId !== handlePointer.id) return;
      if (!isMobileCategory()) { clearHandlePointer(); return; }
      const dx = event.clientX - handlePointer.x, dy = event.clientY - handlePointer.y;
      if (Math.abs(dy) > SWIPE.vertical || dx < -SWIPE.intent) {
        clearHandlePointer(); return;
      }
      if (dx >= SWIPE.intent && dx >= SWIPE.ratio * Math.abs(dy))
        handlePointer.horizontal = true;
    }
    function endHandlePointer(event) {
      if (!handlePointer || event.pointerId !== handlePointer.id) return;
      const current = handlePointer, dx = event.clientX - current.x,
        dy = event.clientY - current.y;
      clearHandlePointer();
      // A short drag should not turn into a synthetic button click.
      if (dx >= 18 && dx >= SWIPE.ratio * Math.abs(dy)) suppressPointerClick();
      if (isMobileCategory() && current.horizontal && dx >= SWIPE.distance &&
          Math.abs(dy) <= SWIPE.vertical && dx >= SWIPE.ratio * Math.abs(dy)) openPanel();
    }
    function clickOpen(event) {
      if (suppressClick && event.detail !== 0) {
        event.preventDefault?.(); return;
      }
      toggleFilters();
    }
    function clearPanelPointer() {
      if (!panelPointer) return;
      try { panel.releasePointerCapture?.(panelPointer.id); } catch {}
      panelPointer = null;
    }
    function beginPanelPointer(event) {
      if (event.pointerType === 'touch' && event.isPrimary === false) {
        clearPanelPointer(); return;
      }
      if (event.pointerType !== 'touch' || !isMobileCategory() ||
          !panel.classList.contains('xt-open') || isExcludedTouch(event.target)) return;
      clearPanelPointer();
      panelPointer = { id: event.pointerId, x: event.clientX, y: event.clientY,
        horizontal: false };
      try { panel.setPointerCapture?.(event.pointerId); } catch {}
    }
    function movePanelPointer(event) {
      if (!panelPointer || event.pointerId !== panelPointer.id) return;
      if (!isMobileCategory() || !panel.classList.contains('xt-open')) {
        clearPanelPointer(); return;
      }
      const dx = panelPointer.x - event.clientX, dy = event.clientY - panelPointer.y;
      if (Math.abs(dy) > SWIPE.vertical || dx < -SWIPE.intent) {
        clearPanelPointer(); return;
      }
      if (dx >= SWIPE.intent && dx >= SWIPE.ratio * Math.abs(dy))
        panelPointer.horizontal = true;
    }
    function endPanelPointer(event) {
      if (!panelPointer || event.pointerId !== panelPointer.id) return;
      const current = panelPointer, dx = current.x - event.clientX,
        dy = event.clientY - current.y;
      clearPanelPointer();
      if (isMobileCategory() && current.horizontal && dx >= SWIPE.distance &&
          Math.abs(dy) <= SWIPE.vertical && dx >= SWIPE.ratio * Math.abs(dy)) closePanel();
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
    const beginGripPointer = event => beginHandlePointer(event, edgeGrip);
    function syncVisibility() {
      edgeGrip.hidden = panel.hidden || !isCategoryPage() || panel.classList.contains('xt-open');
      if (!isMobileCategory()) { clearHandlePointer(); clearPanelPointer(); }
      // Another script can alter a class without using our close control.
      // Release the body lock even when the drawer already looks closed.
      if (previousBodyOverflow !== null && !panel.classList.contains('xt-open')) {
        closePanel(false); return;
      }
      if (isCategoryPage() && !panel.hidden &&
          !(mobileMedia?.matches && panel.classList.contains('xt-inline-open')) &&
          !(!mobileMedia?.matches && panel.classList.contains('xt-open'))) return;
      cancelGesture();
      closePanel(false); // route, resize or orientation changed while open
    }
    function onPageHide() {
      clearHandlePointer(); clearPanelPointer(); cancelGesture(); closePanel(false);
    }
    function attachGestures() {
      if (gesturesAttached) return;
      document.addEventListener('touchstart', openTouch, { capture: true, passive: true });
      panel.addEventListener('touchstart', closeTouch, { passive: true });
      openButton.addEventListener('pointerdown', beginHandlePointer);
      openButton.addEventListener('pointermove', moveHandlePointer);
      openButton.addEventListener('pointerup', endHandlePointer);
      openButton.addEventListener('pointercancel', clearHandlePointer);
      edgeGrip.addEventListener('pointerdown', beginGripPointer);
      edgeGrip.addEventListener('pointermove', moveHandlePointer);
      edgeGrip.addEventListener('pointerup', endHandlePointer);
      edgeGrip.addEventListener('pointercancel', clearHandlePointer);
      panel.addEventListener('pointerdown', beginPanelPointer);
      panel.addEventListener('pointermove', movePanelPointer);
      panel.addEventListener('pointerup', endPanelPointer);
      panel.addEventListener('pointercancel', clearPanelPointer);
      window.addEventListener?.('resize', syncVisibility, { passive: true });
      window.addEventListener?.('popstate', syncVisibility, { passive: true });
      window.addEventListener?.('pagehide', onPageHide, { passive: true });
      window.addEventListener?.('popstate', restoreFromURL, { passive: true });
      window.addEventListener?.('pageshow', restoreFromURL, { passive: true });
      mobileMedia?.addEventListener?.('change', syncVisibility);
      gesturesAttached = true;
    }
    function detachGestures() {
      if (!gesturesAttached) return;
      cancelGesture();
      clearHandlePointer();
      clearPanelPointer();
      clearTimeout(suppressClickTimer); suppressClick = false; suppressClickTimer = null;
      document.removeEventListener('touchstart', openTouch, true);
      panel.removeEventListener('touchstart', closeTouch);
      openButton.removeEventListener('pointerdown', beginHandlePointer);
      openButton.removeEventListener('pointermove', moveHandlePointer);
      openButton.removeEventListener('pointerup', endHandlePointer);
      openButton.removeEventListener('pointercancel', clearHandlePointer);
      edgeGrip.removeEventListener('pointerdown', beginGripPointer);
      edgeGrip.removeEventListener('pointermove', moveHandlePointer);
      edgeGrip.removeEventListener('pointerup', endHandlePointer);
      edgeGrip.removeEventListener('pointercancel', clearHandlePointer);
      panel.removeEventListener('pointerdown', beginPanelPointer);
      panel.removeEventListener('pointermove', movePanelPointer);
      panel.removeEventListener('pointerup', endPanelPointer);
      panel.removeEventListener('pointercancel', clearPanelPointer);
      window.removeEventListener?.('resize', syncVisibility);
      window.removeEventListener?.('popstate', syncVisibility);
      window.removeEventListener?.('pagehide', onPageHide);
      mobileMedia?.removeEventListener?.('change', syncVisibility);
      window.removeEventListener?.('popstate', restoreFromURL);
      window.removeEventListener?.('pageshow', restoreFromURL);
      closePanel(false);
      gesturesAttached = false;
    }
    attachGestures();
    function renderChips() {
      const selected = Object.entries(state.facets).filter(([name, value]) =>
        Object.hasOwn(FACETS, name) && Boolean(value));
      filterCount.hidden = !selected.length;
      filterCount.textContent = String(selected.length);
      openButton.setAttribute('aria-label', selected.length
        ? `Filters, ${selected.length} active` : 'Filters');
      chips.hidden = !selected.length;
      chips.innerHTML = selected.map(([name, value]) => {
        const label = FACETS[name].label;
        return `<button type="button" data-xt-remove="${escapeHTML(name)}" data-xt-value="${escapeHTML(value)}"
          aria-label="Remove ${escapeHTML(label)}: ${escapeHTML(value)}">${escapeHTML(label)}: ${escapeHTML(value)} ×</button>`;
      }).join('') + (selected.length
        ? '<button type="button" data-xt-clear-chip>Clear all</button>' : '');
    }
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
      if (!visible.length && (panel.classList.contains('xt-open') ||
          panel.classList.contains('xt-inline-open'))) closePanel();
      panel.hidden = !visible.length; openButton.hidden = !visible.length;
      edgeGrip.hidden = !visible.length || !isCategoryPage() || panel.classList.contains('xt-open');
      $('.xt-layout').classList[visible.length ? 'remove' : 'add']('xt-no-facets');
      clear.hidden = !Object.values(state.facets).some(Boolean);
      renderChips();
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
        // The grid remains available if metadata fails. Previously loaded
        // choices remain usable for a retry; the native link is error fallback.
      } finally {
        if (generation === state.facetGeneration) state.facetActive = null;
      }
    }
    async function getOrdered(requestConfig,generation,signal) {
      const feed=await arrivalFeed();
      if(signal.aborted||generation!==state.generation)throw Error('Navigation');
      const ids=state.sort==='oldest'?[...feed[category]].reverse():feed[category];
      if(!state.search&&!Object.values(state.facets).some(Boolean))return {ids,pos:0};
      const rows=await collectFullCategory({category,facets:state.facets,search:state.search},
        {transport,config:requestConfig,signal});
      return {ids:byArrival(rows,ids).map(r=>r.id),pos:0};
    }
    async function load({ saveShown = false } = {}) {
      if (state.busy || !state.hasMore) return;
      const generation = state.generation;
      state.busy = true; state.active = new AbortController();
      status.textContent = state.count ? 'Loading more records…' : 'Loading records…';
      more.hidden = true; more.textContent = 'Load more records'; message.textContent = '';
      try {
        const batchSeen = new Set(state.seen);
        const requestConfig = { categories: config.categories || CATEGORIES,
          facetConfig: state.facetConfig, searchConfig, sortConfig };
        const complete = sortConfig.options.some(option =>
          option.id === state.sort && option.mode === 'complete' && option.verified);
        let batch;
        if (complete) {
          if (!state.fullRows) {
            const key = JSON.stringify([category, Object.entries(state.facets).sort(), state.search]);
            const cached = fullCache.get(key);
            let all;
            if (cached && Date.now() - cached.at < FULL_CACHE_MS) all = cached.rows;
            if (!all) {
              status.textContent = 'Organising the full ' + preset.label + ' catalogue…';
              all = await collectFullCategory({ category, facets: state.facets,
                search: state.search }, { transport, config: requestConfig, signal: state.active.signal,
                onProgress: ({ page, eligibleCount }) => {
                  if (generation === state.generation)
                    status.textContent = 'Organising the full ' + preset.label +
                      ' catalogue… ' + eligibleCount + ' records checked across ' + page + ' pages';
                } });
              if (generation !== state.generation) return;
              fullCache.set(key, { at: Date.now(), rows: all });
              if (fullCache.size > 3) fullCache.delete(fullCache.keys().next().value);
            }
            state.fullRows = sortFullRows(all, state.sort);
          }
          const rows = state.fullRows.slice(state.count, state.count + PAGE_SIZE);
          for (const row of rows) batchSeen.add(row.id);
          batch = { rows, hasMore: state.count + rows.length < state.fullRows.length,
            nextPage: null };
        } else {
          const signal=state.active.signal;
          if(!state.plain){
            try{
              const cursor=state.arrivalCursor||await getOrdered(requestConfig,generation,signal);
              if(signal.aborted||generation!==state.generation)return;
              batch=await arrivalBatch(cursor,category,signal,transport,batchSeen);
              if(signal.aborted||generation!==state.generation)return;
              if(!batch.rows.length&&state.count===0&&cursor.ids.length)throw Error('Unavailable');
              state.arrivalCursor={ids:cursor.ids,pos:batch.pos};
              root.setAttribute('data-xt-order','arrivals');
            } catch(error){
              if(generation!==state.generation||signal.aborted)return;
              if(state.count) {
                status.textContent=state.count+' records shown';
                more.textContent='Try again'; more.hidden=false;
                state.targetShown=state.count;
                return;
              }
              batchSeen.clear(); state.plain=true;
            }
          }
          if(state.plain){
            root.setAttribute('data-xt-order','native');
            batch=await collectBatch({category,page:state.nextPage,facets:state.facets,
              search:state.search,sort:state.sort},{transport,config:requestConfig,signal,seen:batchSeen});
          }
        }
        if (generation !== state.generation) return;
        state.seen = batchSeen;
        state.nextPage = batch.nextPage; state.hasMore = batch.hasMore;
        if (staleGrid) {
          grid.replaceChildren(); staleGrid = false;
          grid.classList.remove('xt-updating'); grid.removeAttribute('aria-busy');
        }
        if (batch.rows.length) {
          grid.insertAdjacentHTML('beforeend', batch.rows.map(cardHTML).join(''));
          state.count += batch.rows.length;
        }
        grid.hidden = !state.count;
        const filtered = Object.values(state.facets).some(Boolean) || Boolean(state.search.trim());
        // A successful response owns the visible grid, including text-only
        // coverless cards and a real empty state.
        hideNativeCollection(true);
        status.textContent = state.count + ' records shown';
        if (!state.count) {
          if (filtered) {
            const description = state.hasMore
              ? 'No matching records loaded yet. Try loading more.'
              : 'No records matched these filters.';
            message.innerHTML = `<p>${description}</p>
              <button type="button" class="xt-empty-clear" data-xt-empty-clear>Clear filters</button>`;
          } else {
            message.textContent = state.hasMore
              ? 'No records loaded yet. Try loading more.' : 'No records available.';
          }
        } else if (!batch.rows.length && state.hasMore) {
          message.textContent = 'No additional records on these pages. Try loading more.';
        }
        fallback.hidden = true;
        more.hidden = !state.hasMore;
        if (saveShown && state.count > PAGE_SIZE) persist('replace');
      } catch (error) {
        if (generation !== state.generation) return;
        status.textContent = 'Catalogue temporarily unavailable';
        message.innerHTML = '<p class="xt-error">We could not load these records. Try again or use the standard catalogue link below.</p>';
        grid.hidden = true; hideNativeCollection(false);
        fallback.hidden = false; more.textContent = 'Try again'; more.hidden = false;
      } finally {
        if (generation === state.generation) {
          state.busy = false; state.active = null;
          if (fallback.hidden && state.count < state.targetShown && state.hasMore)
            queueMicrotask(() => { if (generation === state.generation) load(); });
        }
      }
    }
    function restart(targetShown = PAGE_SIZE, refreshOptions = true) {
      state.generation++;
      state.active?.abort();
      state.arrivalCursor=null; state.plain=false;
      root.removeAttribute('data-xt-order');
      stockNote.hidden = true; stockUpdate.hidden = true;
      state.busy = false; state.nextPage = 1; state.hasMore = true; state.fullRows = null;
      state.seen = new Set(); state.count = 0; state.targetShown = targetShown;
      staleGrid = Boolean(grid.children.length);
      if (staleGrid) {
        grid.classList.add('xt-updating');grid.setAttribute('aria-busy','true');
      } else grid.replaceChildren();
      grid.hidden = false; hideNativeCollection(true);
      fallback.hidden = true;
      renderChips();
      if (refreshOptions) refreshFacetOptions();
      load();
    }
    fields.addEventListener('change', event => {
      const name = event.target?.getAttribute('data-xt-facet');
      if (!Object.hasOwn(FACETS, name)) return;
      const value = event.target.value;
      if (value && !state.facetConfig[name]?.options.some(option => option.value === value)) return;
      if (value) state.facets[name] = value;
      else delete state.facets[name];
      clear.hidden = !Object.values(state.facets).some(Boolean);
      persist('push', PAGE_SIZE);
      restart();
    });
    function clearFilters() {
      state.facets = {};
      state.search = '';
      if (searchInput) searchInput.value = '';
      renderFacetOptions(state.facetConfig);
      persist('push', PAGE_SIZE);
      restart();
    }
    clear.addEventListener('click', clearFilters);
    chips.addEventListener('click', event => {
      const button = event.target?.closest?.('[data-xt-remove],[data-xt-clear-chip]');
      if (!button) return;
      if (button.hasAttribute('data-xt-clear-chip')) { clearFilters(); return; }
      const name = button.getAttribute('data-xt-remove');
      const value = button.getAttribute('data-xt-value');
      if (!Object.hasOwn(FACETS, name) || state.facets[name] !== value) return;
      delete state.facets[name];
      persist('push', PAGE_SIZE);
      restart();
      (chips.querySelector?.('button') || openButton).focus({ preventScroll: true });
    });
    message.addEventListener('click', event => {
      if (event.target?.closest?.('[data-xt-empty-clear]')) clearFilters();
    });
    const searchInput = $('[data-xt-search]');
    let debounce;
    searchInput?.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { state.search = searchInput.value.trim(); restart(); }, 250);
    });
    $('[data-xt-sort]')?.addEventListener('change', event => {
      if (!SORTS.options.some(option => option.id === event.target.value && option.verified)) return;
      state.sort = event.target.value; persist('push', PAGE_SIZE); restart(PAGE_SIZE, false);
    });
    function setView(view, save = false) {
      if (view !== 'grid' && view !== 'list') return;
      state.view = view;
      grid.classList[view === 'list' ? 'add' : 'remove']('xt-list');
      gridView.setAttribute('aria-pressed', String(view === 'grid'));
      listView.setAttribute('aria-pressed', String(view === 'list'));
      if (save) persist();
    }
    gridView.addEventListener('click', () => setView('grid', true));
    listView.addEventListener('click', () => setView('list', true));
    more.addEventListener('click', () => load({ saveShown: true }));
    openButton.addEventListener('click', clickOpen);
    edgeGrip.addEventListener('click', clickOpen);
    $('[data-xt-close]').addEventListener('click', closePanel);
    scrim.addEventListener('click', closePanel);
    app.addEventListener('keydown', event => {
      const modal = panel.classList.contains('xt-open');
      const inline = panel.classList.contains('xt-inline-open');
      if (!modal && !inline) return;
      if (event.key === 'Escape') { closePanel(); return; }
      if (!modal) return;
      if (event.key !== 'Tab') return;
      const focusable = [...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]')]
        .filter(node => !node.hidden);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    function restoreFromURL() {
      if (!ready || !isCategoryPage()) return;
      const current = window.location.pathname + window.location.search + window.location.hash;
      if (current === lastURL && state.generation) return;
      lastURL = current;
      const saved = browseStateFromURL(window.location.href, baseFacetConfig);
      state.sort = saved.sort; state.facets = saved.facets;
      $('[data-xt-sort]').value = saved.sort;
      setView(saved.view);
      renderFacetOptions(baseFacetConfig);
      closePanel(false);
      restart(saved.shown, false);
    }
    // Ordinary visits can request the first records while facet metadata is in
    // flight. A URL with facet values still waits for the real option list so
    // only verified category filters are restored.
    const hasFacetURL = Object.keys(FACETS).some(name =>
      new URLSearchParams(window.location.search).has(STATE_PARAMS[name]));
    if (!hasFacetURL) { ready = true; lastURL = ''; restoreFromURL(); }
    fetchFacetOptions({ category }, { transport, config, signal: undefined })
      .then(latest => { if (!isCategoryPage()) return;
        baseFacetConfig = latest;
        if (hasFacetURL) { ready = true; lastURL = ''; restoreFromURL(); }
        else renderFacetOptions(latest); })
      .catch(() => { if (!isCategoryPage() || !hasFacetURL) return;
        baseFacetConfig = {}; ready = true; lastURL = ''; restoreFromURL(); });
    return { reload: restart, version: VERSION, attachGestures, detachGestures, syncVisibility,
      restoreFromURL };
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
    if(location.pathname==='/'||homeStates.size)refreshHome();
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
      const homeChanged=(location.pathname==='/'||homeStates.size) && mutations.some(m=>
        m.target.closest?.('#article.homepage .block.collection') || [...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&
        (n.matches?.('#article.homepage,.block.collection,.entries')||n.querySelector?.('#article.homepage,.block.collection'))));
      if (scheduled || !homeChanged&&!mutations.some(mutation => [...mutation.addedNodes].some(node =>
        node.nodeType === 1 && (node.matches?.(ROOT_SELECTOR) ||
          node.closest?.(ROOT_SELECTOR) || node.querySelector?.(ROOT_SELECTOR))))) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; mountAll(); });
    });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
    lifecycleObserver = observer;
    return observer;
  }
  return { VERSION, CATEGORY_ROUTES, CATEGORIES, FACETS, SEARCH, SORTS, QUERY, FACET_QUERY, verifyArrivalIndex, liveArrivals, arrivalBatch, byArrival, refreshHome,
    STATE_PARAMS, browseStateFromURL, browseURL,
    buildVariables, parseFacetResponse, fetchFacetOptions, normalizeItem, parseResponse,
    fetchPage, collectBatch, collectFullCategory, sortFullRows,
    safeProductPath, safeImageURL, mount, mountAll, start };
});

