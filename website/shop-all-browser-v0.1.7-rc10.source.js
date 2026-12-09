/* Crosstalk Records — complete, in-stock catalogue browser.
 * Mounted only on the Shop All article. The native catalogue link remains
 * available until a complete public inventory scan has been validated.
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
  const VERSION = '0.1.7-rc10';
  const ROUTE = '/shop-all';
  const ROOT = '[data-xt-all-browser]';
  const PAGE_SIZE = 24;
  const API_LIMIT = 100;
  const MAX_PAGES = 30;
  const SCAN_CONCURRENCY = 8;
  const CACHE_MS = 10 * 60 * 1000;
  const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
  const CACHE_KEY = 'xt-shop-all-v3';
  const CACHE_SCHEMA = 3;
  /* PUBLIC_SEED_PLACEHOLDER */
  const HOSTS = new Set(['www.crosstalkrecords.com', 'crosstalkrecords.com',
    'crosstalk-records.common-ground.io']);
  const GENRES = ['Rock', 'Pop', 'Electronic', 'Funk / Soul',
    'Folk, World, & Country', 'Jazz', 'Hip Hop', 'Blues', 'Reggae',
    'Stage & Screen', 'Classical', "Children's", 'Non-Music', 'Latin', 'Brass & Military'];
  const FORMATS = ['LP', '7"', '12"', 'EP', 'Single', '45 RPM', 'Reissue',
    'Limited Edition', 'Remastered', 'Record Store Day', 'Compilation', 'Mono'];
  const SORTS = [
    ['recent', 'Recently added'], ['az', 'A–Z (artist or product)'],
    ['za', 'Z–A (artist or product)'],
    ['title-az', 'Title A–Z'], ['title-za', 'Title Z–A'],
    ['oldest', 'Oldest added'],
    ['price-low', 'Price: low to high'], ['price-high', 'Price: high to low']
  ];
  const PARAMS = { sort: 'xt_sort', q: 'xt_q', media: 'xt_media', condition: 'xt_condition',
    genre: 'xt_genre', format: 'xt_format', year: 'xt_year', country: 'xt_country',
    price: 'xt_price', letter: 'xt_letter', view: 'xt_view', shown: 'xt_shown' };
  const QUERY = `query CrosstalkShopAll($filters: InventoryFiltersInput!, $pagination: PaginationInput!) {
    inventoryItems(filters:$filters,pagination:$pagination) {
      items {
        id uri type isForbiddenForSale
        data { title country genres releaseDate artists { name }
          images { uri } formats { name descriptions } }
        listings { id secondHand preOrder prices { sale } stock { quantity } }
      }
      pagination { page hasMore limit }
    }
  }`;
  const collator = new Intl.Collator('en-AU', { sensitivity: 'base', numeric: true });
  const esc = value => String(value ?? '').replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  function productPath(uri, id, type) {
    try {
      const url = new URL(uri, 'https://www.crosstalkrecords.com');
      const prefix = type === 'ReleaseItem' ? 'release' : type === 'ProductItem' ? 'product' :
        type === 'BookItem' ? 'book' : null;
      const match = url.pathname.match(/^\/(release|product|book)\/(\d+)(?:\/[^?#]*)?\/?$/i);
      return prefix && url.protocol === 'https:' && HOSTS.has(url.hostname) &&
        !url.username && !url.password && !url.port && match?.[1].toLowerCase() === prefix &&
        match[2] === String(id) ? url.pathname : null;
    } catch { return null; }
  }
  function imageURL(uri) {
    try {
      const url = new URL(uri);
      return url.protocol === 'https:' && !url.username && !url.password &&
        !/\/MissingItem_[^/]*\.(?:jpe?g|png|webp)$/i.test(url.pathname) ? url.toString() : null;
    } catch { return null; }
  }
  function normalize(item, position) {
    if (!/^(ReleaseItem|ProductItem|BookItem)$/.test(item?.type || '') ||
        item.isForbiddenForSale || !/^\d+$/.test(String(item.id))) return null;
    const path = productPath(item.uri, item.id, item.type);
    if (!path) return null;
    const offers = (Array.isArray(item.listings) ? item.listings : []).filter(l =>
      (l?.stock?.quantity === null || (Number.isInteger(l?.stock?.quantity) && l.stock.quantity > 0)) &&
      Number.isFinite(l?.prices?.sale) && l.prices.sale >= 0).map(l => ({
      price: l.prices.sale, used: Boolean(l.secondHand), preOrder: Boolean(l.preOrder)
    }));
    if (!offers.length) return null;
    const data = item.data || {};
    const formats = (Array.isArray(data.formats) ? data.formats : [])
      .flatMap(f => [f?.name, ...(Array.isArray(f?.descriptions) ? f.descriptions : [])])
      .filter(Boolean);
    const isVinyl = formats.some(v => String(v).toLowerCase() === 'vinyl');
    const isCD = formats.some(v => String(v).toLowerCase() === 'cd');
    const media = item.type !== 'ReleaseItem' ? 'Shop goods' :
      isVinyl ? 'Vinyl' : isCD ? 'CD' : 'Other music';
    const artist = (Array.isArray(data.artists) ? data.artists : [])
      .map(a => a?.name).filter(Boolean).join(', ');
    const title = String(data.title || 'Untitled');
    const date = data.releaseDate ? new Date(data.releaseDate) : null;
    const year = date && Number.isFinite(date.getTime()) ? date.getUTCFullYear() : null;
    return { id: String(item.id), path, position, title,
      artist: artist || (item.type === 'ReleaseItem' ? 'Various' : ''),
      sortName: artist || title, media, formats: [...new Set(formats)],
      genres: Array.isArray(data.genres) ? data.genres.filter(v => typeof v === 'string') : [],
      country: String(data.country || ''),
      year: Number.isInteger(year) && year >= 1800 && year <= 2100 ? String(year) : '',
      image: (Array.isArray(data.images) ? data.images : [])
        .map(im => imageURL(im?.uri)).find(Boolean) || null,
      offers };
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
      assert(response.ok, 'Inventory request failed');
      return await response.json();
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', relay); }
  }
  async function fetchAll(query, signal, progress = () => {}, firstPageReady = () => {}) {
    const rows = [], ids = new Set();
    const request = page => query({ query: QUERY,
      variables: { filters: { stock: 'inStock' },
        pagination: { page, limit: API_LIMIT, sort: 'created', order: -1 } }, signal });
    function accept(page, body) {
      assert(!body?.errors?.length, 'Inventory API error');
      const result = body?.data?.inventoryItems;
      assert(Array.isArray(result?.items) && result.pagination?.page === page &&
        typeof result.pagination.hasMore === 'boolean', 'Unexpected inventory response');
      assert(result.items.length || !result.pagination.hasMore, 'Incomplete inventory page');
      for (const item of result.items) {
        assert(item?.id && !ids.has(String(item.id)), 'Inventory changed during scan');
        ids.add(String(item.id));
        const row = normalize(item, rows.length);
        if (row) rows.push(row);
      }
      progress({ page, scanned: ids.size });
      return result.pagination.hasMore;
    }
    if (signal?.aborted) throw new Error('Aborted');
    const hasMore = accept(1, await request(1));
    // The first page is a truthful recent-stock preview. Complete sorts and
    // filters remain disabled until every page has passed validation.
    firstPageReady(rows.slice());
    if (!hasMore) return rows;
    // Request a small window concurrently, then validate in page order. A
    // changing catalogue still fails closed on missing or repeated items.
    for (let first = 2; first <= MAX_PAGES; first += SCAN_CONCURRENCY) {
      if (signal?.aborted) throw new Error('Aborted');
      const pages = Array.from({ length: Math.min(SCAN_CONCURRENCY, MAX_PAGES - first + 1) },
        (_, index) => first + index);
      const batch = await Promise.allSettled(pages.map(request));
      for (let index = 0; index < pages.length; index++) {
        if (signal?.aborted) throw new Error('Aborted');
        const response = batch[index];
        if (response.status === 'rejected') throw response.reason;
        const body = response.value, page = pages[index];
        if (!accept(page, body)) return rows;
      }
    }
    throw new Error('Inventory exceeds complete scan limit');
  }
  function priceFor(row, condition = '') {
    const offers = row.offers.filter(o => !condition || (condition === 'Used') === o.used);
    if (!offers.length) return null;
    const offer = offers.reduce((best, o) => o.price < best.price ? o : best);
    return { price: offer.price, count: offers.length, preOrder: offer.preOrder,
      condition: offers.every(o => o.used) ? 'Used' : offers.every(o => !o.used) ? 'New' : 'New & used' };
  }
  function previewRows(rows) {
    return rows.flatMap(row => {
      const offer = priceFor(row);
      return offer ? [{ ...row, ...offer }] : [];
    });
  }
  function validRows(rows) {
    return Array.isArray(rows) && rows.length > 100 && rows.length <= 3000 && rows.every(r =>
      r && /^\d+$/.test(String(r.id)) &&
      productPath(r.path,r.id,r.path?.startsWith('/release/')?'ReleaseItem':
        r.path?.startsWith('/product/')?'ProductItem':'BookItem') &&
      typeof r.title === 'string' && typeof r.sortName === 'string' &&
      Array.isArray(r.formats) && Array.isArray(r.genres) &&
      Array.isArray(r.offers) && r.offers.length && r.offers.every(o =>
        Number.isFinite(o.price) && o.price >= 0 && typeof o.used === 'boolean'));
  }
  function validPublicSeed(candidate, now=Date.now()) {
    // The dated browse view remains useful if the background stock check is
    // delayed or unavailable. Item pages still own price and availability.
    if (!Number.isSafeInteger(candidate?.at) || candidate.at <= 0 ||
        candidate.at > now + 60000 || !validRows(candidate.rows)) return null;
    return { at: candidate.at, rows: candidate.rows, seed: true };
  }
  function readCache(storage, session, now=Date.now()) {
    for(const [source,key] of [[storage,CACHE_KEY],[storage,'xt-shop-all-v2'],[session,'xt-shop-all-v1']]) {
      try {
        const cached=JSON.parse(source?.getItem(key)||'null');
        if(cached?.at<=now+60000 && now-cached.at>=0 && now-cached.at<CACHE_MAX_AGE_MS &&
          (key===CACHE_KEY ? cached.schema===CACHE_SCHEMA :
            key==='xt-shop-all-v2' ? cached.schema===2 : cached.version==='0.1.4-rc5') &&
          validRows(cached.rows)) return {at:cached.at,rows:cached.rows};
      } catch {}
    }
    return null;
  }
  function firstLetter(name) {
    const match = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/^[^A-Za-z0-9]+/, '').match(/^[A-Za-z]/);
    return match ? match[0].toUpperCase() : '#';
  }
  function searchText(value) {
    return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  function filterRows(rows, state) {
    const q = searchText(state.q.trim());
    return rows.flatMap(row => {
      const offer = priceFor(row, state.condition);
      if (!offer || state.media && row.media !== state.media ||
          state.genre && !row.genres.includes(state.genre) ||
          state.format && !row.formats.includes(state.format) ||
          state.year && row.year !== state.year ||
          state.country && row.country !== state.country ||
          state.letter && firstLetter(row.sortName) !== state.letter ||
          q && !searchText(row.artist + ' ' + row.title).includes(q)) return [];
      const p = offer.price;
      if (state.price && !({under25:p<25,from25:p>=25&&p<50,
        from50:p>=50&&p<100,from100:p>=100&&p<200,over200:p>=200})[state.price]) return [];
      return [{ ...row, ...offer }];
    });
  }
  function sorted(rows, sort) {
    return [...rows].sort((a,b) => {
      if (sort === 'recent') return a.position - b.position;
      if (sort === 'oldest') return b.position - a.position;
      const key = sort.startsWith('title') ? 'title' : sort.startsWith('price') ? 'price' : 'sortName';
      const dir = sort === 'za' || sort === 'title-za' || sort === 'price-high' ? -1 : 1;
      const first = key === 'price' ? a.price-b.price : collator.compare(a[key],b[key]);
      return first*dir || collator.compare(a.sortName,b.sortName) ||
        collator.compare(a.title,b.title) || collator.compare(a.id,b.id);
    });
  }
  // Compare what the current filters and sort actually show. Changes outside
  // this view can be adopted quietly without replacing cards or moving focus.
  function refreshPlan(before, after, state, holdPosition) {
    const view = rows => sorted(filterRows(rows,state),state.sort);
    const previous = view(before), next = view(after);
    const signature = rows => JSON.stringify(rows.map(row => [row.id,row.path,
      row.title,row.artist,row.image,row.media,row.price,row.count,row.condition,row.preOrder]));
    if (signature(previous) === signature(next)) return 'quiet';
    if (!holdPosition) return 'apply';
    const ids = new Set(previous.map(row => row.id));
    return next.some(row => !ids.has(row.id)) ? 'new' : 'changed';
  }
  function options(rows) {
    const values = key => new Set(rows.flatMap(row => key === 'genre' ? row.genres :
      key === 'format' ? row.formats : [row[key]]).filter(Boolean));
    return { media: ['Vinyl','CD','Other music','Shop goods'].filter(v=>values('media').has(v)),
      genre: GENRES.filter(v=>values('genre').has(v)),
      format: FORMATS.filter(v=>values('format').has(v)),
      year: [...values('year')].sort((a,b)=>b.localeCompare(a)),
      country: [...values('country')].sort((a,b)=>collator.compare(a,b)) };
  }
  function stateFromURL(href, choices) {
    const p = new URL(href,'https://www.crosstalkrecords.com').searchParams;
    const state = { sort: SORTS.some(([id])=>id===p.get(PARAMS.sort)) ? p.get(PARAMS.sort) : 'recent',
      q: (p.get(PARAMS.q)||'').slice(0,100), view:p.get(PARAMS.view)==='list'?'list':'grid',
      shown:PAGE_SIZE };
    for (const key of ['media','genre','format','year','country']) {
      const v=p.get(PARAMS[key]); state[key]=v&&choices[key].includes(v)?v:'';
    }
    state.condition=['New','Used'].includes(p.get(PARAMS.condition))?p.get(PARAMS.condition):'';
    state.price=['under25','from25','from50','from100','over200'].includes(p.get(PARAMS.price))?p.get(PARAMS.price):'';
    state.letter=/^(#|[A-Z])$/.test(p.get(PARAMS.letter)||'')?p.get(PARAMS.letter):'';
    const count=Number(p.get(PARAMS.shown));
    if(Number.isSafeInteger(count)&&count>=PAGE_SIZE&&count<=3000)
      state.shown=Math.ceil(count/PAGE_SIZE)*PAGE_SIZE;
    return state;
  }
  function stateURL(href, state) {
    const url=new URL(href,'https://www.crosstalkrecords.com');
    Object.values(PARAMS).forEach(k=>url.searchParams.delete(k));
    for (const key of ['sort','q','media','condition','genre','format','year','country','price','letter','view']) {
      const v=state[key];
      if(v && !(key==='sort'&&v==='recent') && !(key==='view'&&v==='grid')) url.searchParams.set(PARAMS[key],v);
    }
    if(state.shown>PAGE_SIZE)url.searchParams.set(PARAMS.shown,String(state.shown));
    return url.pathname+url.search+url.hash;
  }
  function card(row) {
    const cover=row.image ? `<img src="${esc(row.image)}" alt="${esc(row.artist?`Cover of ${row.artist} — ${row.title}`:row.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` :
      '<span class="xt-cover-missing" aria-hidden="true"><small>No image</small></span>';
    const price='A$'+new Intl.NumberFormat('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(row.price);
    return `<article class="xt-card" data-xt-item-id="${esc(row.id)}"><a href="${esc(row.path)}"><div class="xt-cover">${cover}</div>
      <div class="xt-meta"><span>${row.count>1?'From ':''}${esc(price)}</span><span>${esc(row.condition)}</span></div>
      <strong>${esc(row.artist||row.title)}</strong>${row.artist?`<span class="xt-title">${esc(row.title)}</span>`:''}
      <small>${esc(row.media)}${row.preOrder?' · Pre-order':''}</small></a></article>`;
  }
  const CSS=`
    ${ROOT}{display:block;max-width:1132px;margin:0 auto 64px;padding:0 16px;color:#211d1b;font:15px/1.5 Arial,sans-serif}
    ${ROOT} *{box-sizing:border-box}${ROOT} [hidden]{display:none!important}
    ${ROOT} .xt-lead{display:flex;justify-content:space-between;align-items:end;gap:18px;border-top:1px solid #d8d3d0;padding-top:18px;margin:24px 0 18px}
    ${ROOT} h2{font:600 clamp(28px,3.6vw,42px)/1.1 Georgia,serif;margin:0}
    ${ROOT} .xt-lead p{max-width:460px;color:#5c5551;margin:0}
    ${ROOT} .xt-search{display:flex;gap:10px;margin:0 0 16px}
    ${ROOT} .xt-search label{flex:1;font-weight:700;font-size:13px}
    ${ROOT} .xt-search input{display:block;width:100%;height:48px;margin-top:5px;border:1px solid #aaa19b;border-radius:6px;padding:8px 13px;font:16px Arial,sans-serif}
    ${ROOT} button,${ROOT} select{font:inherit}
    ${ROOT} .xt-search button,${ROOT} .xt-filter-button,${ROOT} .xt-more{min-height:44px;border:1px solid #211d1b;border-radius:6px;background:#211d1b;color:#fff;padding:9px 15px;font-weight:700}
    ${ROOT} .xt-search button{align-self:end;height:48px}
    ${ROOT} .xt-tools{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px}
    ${ROOT} .xt-tools select,${ROOT} .xt-facets select{min-height:44px;min-width:180px;border:1px solid #aaa19b;border-radius:6px;padding:7px;background:#fff;color:#211d1b}
    ${ROOT} .xt-view{display:flex;margin-left:auto;border:1px solid #d5d0cb;border-radius:6px;padding:2px}
    ${ROOT} .xt-view button{min-height:44px;min-width:48px;border:0;border-radius:4px;background:transparent;color:#211d1b;padding:6px 10px}
    ${ROOT} .xt-view button[aria-pressed="true"]{background:#211d1b;color:#fff}
    ${ROOT} .xt-letters{display:flex;flex-wrap:wrap;gap:3px;margin:5px 0 14px}
    ${ROOT} .xt-letters button{min-width:32px;min-height:36px;border:0;background:transparent;color:#211d1b;font-size:13px;font-weight:700}
    ${ROOT} .xt-letters button[aria-pressed="true"]{background:#211d1b;color:#fff;border-radius:4px}
    ${ROOT} .xt-facets{display:none;background:#faf8f5;border:1px solid #d8d3d0;border-radius:9px;padding:18px;margin:0 0 18px}
    ${ROOT} .xt-facets.open{display:block}${ROOT} .xt-facet-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}
    ${ROOT} .xt-facets label{display:block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.07em}
    ${ROOT} .xt-facets select{display:block;width:100%;min-width:0;margin-top:5px}
    ${ROOT} .xt-clear{min-height:44px;margin:14px 0 0;border:1px solid #211d1b;border-radius:5px;background:#fff;padding:8px 14px}
    ${ROOT} .xt-chips{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:10px}
    ${ROOT} .xt-chips button{min-height:38px;border:1px solid #d5d0cb;border-radius:20px;background:#fff;padding:5px 11px;font-size:12px}
    ${ROOT} .xt-status{display:block;margin:0 0 8px;color:#59524e;font-size:13px}
    ${ROOT} .xt-freshness{display:block;margin:0 0 14px;color:#675b54;font-size:12px}
    ${ROOT} .xt-update-notice{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;margin:0 0 12px;color:#59524e;font-size:13px}
    ${ROOT} .xt-update{min-height:44px;border:0;background:transparent;color:#211d1b;padding:4px 0;font-size:13px;font-weight:700;text-decoration:underline;text-underline-offset:3px}
    ${ROOT} .xt-indexing .xt-status:before{content:'';display:inline-block;width:8px;height:8px;margin-right:9px;border-radius:50%;background:#66518a;animation:xt-scan-pulse 1.2s ease-in-out infinite}
    ${ROOT} .xt-indexing :is(button,select,input):disabled{opacity:.55;cursor:wait}
    @keyframes xt-scan-pulse{50%{opacity:.22;transform:scale(.65)}}
    ${ROOT} .xt-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:26px 14px}
    ${ROOT} .xt-card{min-width:0}${ROOT} .xt-card a{display:block;color:inherit;text-decoration:none}
    ${ROOT} .xt-card a:hover strong{text-decoration:underline}
    ${ROOT} .xt-cover{aspect-ratio:1;background:#eeeae5;border-radius:7px;overflow:hidden}
    ${ROOT} .xt-cover img{display:block;width:100%;height:100%;object-fit:cover}
    ${ROOT} .xt-cover-missing{display:flex;width:100%;height:100%;align-items:center;justify-content:center;background:#f1efec;color:#6c6761}
    ${ROOT} .xt-cover-missing small{text-transform:uppercase;letter-spacing:.12em;font:600 10px/1.4 Arial,sans-serif}
    ${ROOT} .xt-meta{display:flex;justify-content:space-between;gap:6px;margin-top:7px;font-size:12px;font-weight:700}
    ${ROOT} .xt-meta span:last-child{color:#685f5a;font-weight:400}
    ${ROOT} .xt-card strong,${ROOT} .xt-card .xt-title,${ROOT} .xt-card small{display:block;overflow-wrap:anywhere}
    ${ROOT} .xt-card strong{margin-top:6px;font:700 15px/1.3 Arial,sans-serif}
    ${ROOT} .xt-card .xt-title{color:#56504d;font:14px/1.4 Arial,sans-serif}
    ${ROOT} .xt-card small{color:#756c67;margin-top:4px}
    ${ROOT} .xt-more{display:block;margin:30px auto 0}
    ${ROOT} .xt-grid.list{grid-template-columns:1fr;gap:0}
    ${ROOT} .xt-grid.list .xt-card a{display:grid;grid-template-columns:86px 1fr;grid-template-rows:auto auto auto 1fr;gap:0 15px;border-bottom:1px solid #ded8d3;padding:10px 0}
    ${ROOT} .xt-grid.list .xt-cover{grid-column:1;grid-row:1/span 4;width:86px;height:86px}
    ${ROOT} .xt-grid.list .xt-meta{grid-column:2;grid-row:3;justify-content:start;gap:14px}
    ${ROOT} .xt-grid.list strong{grid-column:2;grid-row:1;margin:0}
    ${ROOT} .xt-grid.list .xt-title{grid-column:2;grid-row:2}
    ${ROOT} .xt-grid.list small{grid-column:2;grid-row:4}
    ${ROOT} .xt-close,${ROOT} .xt-scrim{display:none}
    ${ROOT} :is(button,a,input,select):focus-visible{outline:3px solid #685189;outline-offset:3px}
    @media(max-width:850px){${ROOT} .xt-lead{display:block}${ROOT} .xt-lead p{margin-top:8px}
      ${ROOT} .xt-facet-grid{display:block}${ROOT} .xt-facets label{margin-bottom:14px}
      ${ROOT} .xt-facets,${ROOT} .xt-facets.open{display:block;position:fixed;z-index:1000002;top:0;left:0;bottom:0;width:min(350px,88vw);overflow:auto;margin:0;border:0;border-radius:0;padding:20px;transform:translateX(-110%);visibility:hidden;transition:transform .2s}
      ${ROOT} .xt-facets.open{transform:translateX(0);visibility:visible}
      ${ROOT} .xt-close{display:block;float:right;min-height:44px;min-width:44px;border:0;background:transparent;font-size:26px}
      ${ROOT} .xt-scrim.open{display:block;position:fixed;inset:0;z-index:1000001;background:#211d1b99}
      ${ROOT} .xt-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:590px){${ROOT} .xt-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 12px}
      ${ROOT} .xt-lead{margin:18px 0 14px}${ROOT} .xt-search{align-items:stretch;margin-bottom:12px}
      ${ROOT} .xt-tools{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:7px;margin-bottom:8px}
      ${ROOT} .xt-filter-button{padding:8px 10px}${ROOT} .xt-tools label{min-width:0;font-size:0}
      ${ROOT} .xt-tools select{min-width:0;width:100%;font-size:13px}
      ${ROOT} .xt-view{margin-left:0}${ROOT} .xt-view button{min-width:38px;padding:6px}
      ${ROOT} .xt-letters{flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;white-space:nowrap;margin:0 0 11px;padding:0 0 4px;scrollbar-width:thin}
      ${ROOT} .xt-letters button{flex:0 0 31px;min-width:31px;scroll-snap-align:start}}
    @media(prefers-reduced-motion:reduce){${ROOT} .xt-facets{transition:none}${ROOT} .xt-indexing .xt-status:before{animation:none}}
  `;
  function mount(root, { query=transport, storage=window.localStorage, session=window.sessionStorage }={}) {
    if (!root || root.dataset.xtAllMounted || window.location.pathname.replace(/\/$/,'')!==ROUTE) return null;
    root.dataset.xtAllMounted=VERSION;
    if(!document.getElementById('xt-shop-all-style')){
      const style=document.createElement('style');style.id='xt-shop-all-style';style.textContent=CSS;document.head.appendChild(style);
    }
    const fallback=root.querySelector('[data-xt-all-fallback]');
    const ui=document.createElement('div');ui.className='xt-ui xt-indexing';
    ui.innerHTML=`<div class="xt-lead"><h2>All stock</h2><p>Browse A–Z or narrow by format, condition and price.</p></div>
      <form class="xt-search"><label>Search within current stock<input type="search" maxlength="100" placeholder="Artist, title or product"></label><button type="submit">Search</button></form>
      <div class="xt-tools"><button type="button" class="xt-filter-button" aria-controls="xt-all-filters" aria-expanded="false">Filters</button>
        <label>Sort <select aria-label="Sort">${SORTS.map(([id,label])=>`<option value="${id}">${esc(label)}</option>`).join('')}</select></label>
        <div class="xt-view" role="group" aria-label="Item view"><button type="button" data-view="grid" aria-pressed="true">Grid</button><button type="button" data-view="list" aria-pressed="false">List</button></div></div>
      <div class="xt-letters" role="group" aria-label="Browse by first letter"></div>
      <div class="xt-scrim"></div><aside id="xt-all-filters" class="xt-facets" aria-label="Shop filters"><button type="button" class="xt-close" aria-label="Close filters">×</button><h3>Filters</h3><div class="xt-facet-grid"></div><button type="button" class="xt-clear">Clear filters</button></aside>
      <div class="xt-chips" aria-label="Active filters"></div><span class="xt-status" role="status" aria-live="polite">Loading the shop…</span><span class="xt-freshness" role="status" aria-live="polite" hidden></span><div class="xt-update-notice" hidden><span class="xt-update-message" role="status" aria-live="polite"></span><button type="button" class="xt-update">View updates</button></div>
      <p class="xt-empty" hidden>No items match. Try clearing a filter.</p><div class="xt-grid" role="region" aria-label="Products" tabindex="-1"></div><button type="button" class="xt-more" hidden>Load more items</button>`;
    root.insertBefore(ui,fallback);
    const $=sel=>ui.querySelector(sel), grid=$('.xt-grid'), status=$('.xt-status'), freshness=$('.xt-freshness'), more=$('.xt-more'), update=$('.xt-update');
    const panel=$('.xt-facets'), toggle=$('.xt-filter-button'), scrim=$('.xt-scrim'), notice=$('.xt-update-notice');
    const pendingControls=[...ui.querySelectorAll('input,button,select')];
    pendingControls.forEach(control=>control.disabled=true);
    const canPreview=[...new URLSearchParams(window.location.search).keys()]
      .every(key=>!key.startsWith('xt_'));
    let previewed=false;
    let rows=[], current=[], count=0, choices=null, state=null, priorOverflow=null;
    const controller=new AbortController();
    const cache=readCache(storage,session);
    const seed=validPublicSeed(PUBLIC_SEED);
    const ready=cache && (!seed || cache.at>=seed.at) ? cache : seed;
    let interacted=false, newer=null, facetsDirty=false;
    for(const event of ['pointerdown','input','change','keydown'])
      ui.addEventListener(event,()=>{interacted=true},{passive:true});
    function markSnapshot(at) {
      root.dataset.xtStockSnapshotAt=String(at);
      freshness.hidden=true;freshness.textContent='';notice.hidden=true;newer=null;
    }
    function keepSelectedChoices() {
      if(!state)return;
      for(const key of ['media','genre','format','year','country'])
        if(state[key]&&!choices[key].includes(state[key]))choices[key].push(state[key]);
    }
    function browsePosition() {
      const header=document.querySelector('#header');
      const edge=Math.max(0,header?.getBoundingClientRect().bottom||0);
      const anchor=[...grid.querySelectorAll('.xt-card')].find(card=>{
        const rect=card.getBoundingClientRect();return rect.bottom>edge&&rect.top<window.innerHeight;
      });
      return {x:window.scrollX,y:window.scrollY,id:anchor?.dataset.xtItemId,
        top:anchor?.getBoundingClientRect().top};
    }
    function restorePosition(position) {
      if(!position)return;
      const anchor=position.id&&[...grid.querySelectorAll('.xt-card')]
        .find(card=>card.dataset.xtItemId===position.id);
      const y=anchor?window.scrollY+anchor.getBoundingClientRect().top-position.top:position.y;
      window.scrollTo({left:position.x,top:y,behavior:'instant'});
    }
    function showRows(result,at,preserve=Boolean(state)) {
      const previous=preserve&&state?{...state}:null;
      const position=previous?browsePosition():null;
      rows=result;choices=options(rows);keepSelectedChoices();build();facetsDirty=false;
      pendingControls.forEach(control=>control.disabled=false);ui.classList.remove('xt-indexing');
      if(previous){state=previous;sync();render(previous.shown);
        const anchorIndex=position?.id?current.findIndex(row=>row.id===position.id):-1;
        while(count<=anchorIndex&&count<current.length)loadMore(false);
      }else restore();
      if(fallback)fallback.hidden=true;
      markSnapshot(at);restorePosition(position);
    }
    function adoptQuietly(result,at) {
      rows=result;choices=options(rows);keepSelectedChoices();facetsDirty=true;
      current=sorted(filterRows(rows,state),state.sort);markSnapshot(at);
    }
    function checkPendingUpdate() {
      if(!newer)return;
      const plan=refreshPlan(rows,newer.rows,state,true);
      if(plan==='quiet'){const latest=newer;adoptQuietly(latest.rows,latest.at);return;}
      $('.xt-update-message').textContent=plan==='new'?'New items available':'Updates available';
      update.textContent=plan==='new'?'View new items':'View updates';notice.hidden=false;
    }
    function close(){panel.classList.remove('open');scrim.classList.remove('open');toggle.setAttribute('aria-expanded','false');
      if(priorOverflow!==null){document.body.style.overflow=priorOverflow;priorOverflow=null;}}
    function persist(mode='push'){
      const next=stateURL(window.location.href,state),now=window.location.pathname+window.location.search+window.location.hash;
      if(next!==now)window.history[mode==='replace'?'replaceState':'pushState'](window.history.state,'',next);
    }
    function loadMore(save=true){const batch=current.slice(count,count+PAGE_SIZE);grid.insertAdjacentHTML('beforeend',batch.map(card).join(''));
      count+=batch.length;state.shown=count;status.textContent=`${count} of ${current.length} items shown`;more.hidden=count>=current.length;
      if(save&&batch.length)persist('replace');}
    function render(target=PAGE_SIZE){current=sorted(filterRows(rows,state),state.sort);count=0;grid.replaceChildren();
      $('.xt-empty').hidden=Boolean(current.length);more.hidden=!current.length;
      do{loadMore(false)}while(count<target&&count<current.length);
      grid.classList.toggle('list',state.view==='list');
      ui.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===state.view)));
      ui.querySelectorAll('[data-letter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.letter===state.letter)));
      const chips=$('.xt-chips');chips.replaceChildren();
      for(const key of ['media','condition','genre','format','year','country','price','letter'])if(state[key]){
        const b=document.createElement('button');b.type='button';b.textContent=`${key==='price'?'Price':key==='letter'?'Letter':key[0].toUpperCase()+key.slice(1)}: ${key==='price'?priceLabel(state.price):state[key]} ×`;
        b.addEventListener('click',()=>{state[key]='';sync();render();persist()});chips.appendChild(b);}
      checkPendingUpdate();
    }
    function priceLabel(id){return ({under25:'Under A$25',from25:'A$25–49',from50:'A$50–99',from100:'A$100–199',over200:'A$200+'})[id]||id}
    function field(key,label,vals,all='Any'){
      return `<label>${esc(label)}<select data-facet="${key}" aria-label="${esc(label)}"><option value="">${esc(all)}</option>${vals.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select></label>`;
    }
    function buildFacets(){const prices=['under25','from25','from50','from100','over200'];
      $('.xt-facet-grid').innerHTML=field('media','Type',choices.media,'All types')+
        field('condition','Condition',['New','Used'],'New and used')+
        field('genre','Genre',choices.genre,'Any genre')+
        field('format','Format / edition',choices.format,'Any format')+
        field('year','Release year',choices.year,'Any year')+
        field('country','Country',choices.country,'Any country')+
        `<label>Price<select data-facet="price" aria-label="Price"><option value="">Any price</option>${prices.map(id=>`<option value="${id}">${priceLabel(id)}</option>`).join('')}</select></label>`;
    }
    function build(){buildFacets();
      const letters=$('.xt-letters');letters.innerHTML=`<button type="button" data-letter="" aria-pressed="true">All</button>`+
        ['#',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l=>`<button type="button" data-letter="${l}" aria-pressed="false">${l}</button>`).join('');
    }
    function sync(){ui.querySelector('select[aria-label="Sort"]').value=state.sort;
      $('.xt-search input').value=state.q;
      ui.querySelectorAll('[data-facet]').forEach(s=>s.value=state[s.dataset.facet]||'');}
    function restore(){if(!rows.length||window.location.pathname.replace(/\/$/,'')!==ROUTE)return;
      state=stateFromURL(window.location.href,choices);sync();render(state.shown);}
    toggle.addEventListener('click',()=>{if(facetsDirty){buildFacets();sync();facetsDirty=false;}if(window.matchMedia('(max-width:850px)').matches){
      if(priorOverflow===null)priorOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
      panel.classList.add('open');scrim.classList.add('open');$('.xt-close').focus();
    }else panel.classList.toggle('open');toggle.setAttribute('aria-expanded',String(panel.classList.contains('open')))});
    $('.xt-close').addEventListener('click',close);scrim.addEventListener('click',close);
    ui.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
    $('.xt-clear').addEventListener('click',()=>{for(const k of ['media','condition','genre','format','year','country','price','letter'])state[k]='';sync();render();persist();close()});
    $('.xt-facet-grid').addEventListener('change',e=>{const key=e.target?.dataset?.facet;if(!key||!Object.hasOwn(state,key))return;
      state[key]=e.target.value;render();persist()});
    $('.xt-letters').addEventListener('click',e=>{const b=e.target.closest('[data-letter]');if(!b)return;
      state.letter=b.dataset.letter;render();persist()});
    ui.querySelector('select[aria-label="Sort"]').addEventListener('change',e=>{state.sort=e.target.value;render();persist()});
    ui.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{state.view=b.dataset.view;render(state.shown);persist()}));
    let searchTimer;$('.xt-search input').addEventListener('input',e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{
      if(!state)return;state.q=e.target.value.slice(0,100);render();persist('replace')},160)});
    $('.xt-search').addEventListener('submit',e=>{e.preventDefault();clearTimeout(searchTimer);state.q=$('.xt-search input').value.slice(0,100);render();persist()});
    more.addEventListener('click',()=>loadMore());
    update.addEventListener('click',()=>{if(!newer)return;const latest=newer;clearTimeout(searchTimer);
      state.q=$('.xt-search input').value.slice(0,100);showRows(latest.rows,latest.at);persist('replace');grid.focus({preventScroll:true});});
    window.addEventListener('popstate',restore,{passive:true});
    grid.addEventListener('error',e=>{const im=e.target;if(!im?.matches?.('.xt-cover img'))return;
      const tile=document.createElement('span');tile.className='xt-cover-missing';
      tile.setAttribute('aria-hidden','true');tile.innerHTML='<small>No image</small>';
      im.replaceWith(tile)},true);
    if(ready) {
      showRows(ready.rows,ready.at,false);
      try{if(storage && !storage.getItem(CACHE_KEY) && !ready.seed)
        storage.setItem(CACHE_KEY,JSON.stringify({schema:CACHE_SCHEMA,at:ready.at,rows:ready.rows}));
      }catch{}
    }
    const promise=ready && !ready.seed && Date.now()-ready.at<CACHE_MS ? null : fetchAll(query,controller.signal,({page,scanned})=>{
      if(ready) return;
      else status.textContent=previewed?'Loading more items…':'Loading the shop…';
    },firstRows=>{
      if(ready||!canPreview||!root.isConnected||window.location.pathname.replace(/\/$/,'')!==ROUTE)return;
      grid.innerHTML=previewRows(firstRows).slice(0,PAGE_SIZE).map(card).join('');
      previewed=Boolean(grid.children.length);
      if(previewed)status.textContent='Loading more items…';
    });
    promise?.then(result=>{if(!root.isConnected||window.location.pathname.replace(/\/$/,'')!==ROUTE)return;
      if(!validRows(result))throw new Error('Incomplete catalogue');
      const at=Date.now();
      try{storage?.setItem(CACHE_KEY,JSON.stringify({schema:CACHE_SCHEMA,at,rows:result}))}catch{}
      const plan=state?refreshPlan(rows,result,state,interacted||window.scrollY>350):'apply';
      if(plan==='quiet')adoptQuietly(result,at);
      else if(plan==='new'||plan==='changed'){
        newer={rows:result,at};freshness.hidden=true;checkPendingUpdate();
      }else showRows(result,at);
    }).catch(()=>{if(!root.isConnected)return;
      if(ready){freshness.textContent='Showing saved results. Live stock couldn’t be checked.';freshness.hidden=false;notice.hidden=true;return;}
      ui.remove();root.dataset.xtAllMounted='';
      if(fallback){fallback.hidden=false;fallback.firstChild.textContent='We couldn’t load the shop. ';}});
    const observer=new MutationObserver(()=>{if(root.isConnected&&window.location.pathname.replace(/\/$/,'')===ROUTE)return;
      close();controller.abort();clearTimeout(searchTimer);observer.disconnect();window.removeEventListener('popstate',restore)});
    observer.observe(document.body,{childList:true,subtree:true});
    return {root,abort:()=>controller.abort()};
  }
  let started=false;
  function start(){if(started)return;started=true;const scan=()=>{
    if(window.location.pathname.replace(/\/$/,'')!==ROUTE)return;
    const root=document.querySelector(ROOT);if(root&&!root.dataset.xtAllMounted)mount(root);
  };scan();const observer=new MutationObserver(()=>scan());observer.observe(document.body||document.documentElement,{childList:true,subtree:true});
    window.addEventListener('popstate',scan,{passive:true});}
  return {VERSION,ROUTE,PUBLIC_SEED,QUERY,normalize,fetchAll,previewRows,validRows,validPublicSeed,readCache,filterRows,sorted,refreshPlan,options,stateFromURL,stateURL,transport,mount,start};
});


