/* Crosstalk Records — isolated homepage records shelf.
 * The native 2026 Collection remains the fallback.
 * Reads the public, same-origin Common Ground Client API; it never changes stock,
 * listings, collection membership, basket, checkout or shared Article content.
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
  const VERSION = '0.2.4-rc15';
  const NATIVE_2026_PATH = '/collection/20/2026-releases';
  const PAGE_PATH = '/essential-vinyl';
  const PAGE_ROOT_ID = 'xt-essentials-page-root';
  const HIDDEN_NATIVE = 'xt-essentials-native-hidden';
  const NATIVE_FALLBACK = 'xt-essentials-native-fallback';
  const HIDDEN_FALLBACK = 'xt-essentials-fallback-hidden';
  const LOADING_TEXT = 'Loading records… You can also use Search in the site header.';
  const FAILURE_TEXT = 'The current selection could not load. Use Search in the site header to browse records.';
  const STYLE_ID = 'xt-essentials-style';
  const INITIAL_VISIBLE = 12;
  const MIN_VALID = 8;
  // Owner-editable order. These are release IDs, not sales ranks. The runtime
  // uses fresh eligible offers and artwork; stale IDs disappear from this shelf.
  const IDS = Object.freeze([
    '33388397','8664384','29987029','26806592','2323894','2449546',
    '5876465','22739777','17432941','24557318','14270021','1971075',
    '7408367','1517028','9376862','28423303','24763709','24028367',
    '22814468','11321599','12127942','2848009','4894112565','25012213',
    '5217758759','20599078','7142504451','9810328','13381175','6536984'
  ]);
  const PRODUCT_HOSTS = new Set([
    'crosstalkrecords.com', 'www.crosstalkrecords.com', 'crosstalk-records.common-ground.io'
  ]);
  const QUERY = `query CrosstalkEssentials($ids: [ID]!) {
    items(ids: $ids) {
      id uri type isForbiddenForSale
      data { title artists { name } images { uri } formats { name descriptions } }
      listings { secondHand preOrder prices { sale } stock { quantity } }
    }
  }`;

  function safeProductPath(value, expectedId) {
    try {
      const url = new URL(value, 'https://www.crosstalkrecords.com');
      const match = url.pathname.match(/^\/release\/(\d+)(?:\/[^?#]*)?\/?$/i);
      if (url.protocol !== 'https:' || url.username || url.password || url.port ||
          !PRODUCT_HOSTS.has(url.hostname) || !match || match[1] !== String(expectedId)) return null;
      return url.pathname;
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
  function normalize(item) {
    if (item?.type !== 'ReleaseItem' || item.isForbiddenForSale || !/^\d+$/.test(String(item.id))) return null;
    const id = String(item.id), path = safeProductPath(item.uri, id);
    const title = String(item.data?.title || '').trim();
    const artist = (Array.isArray(item.data?.artists) ? item.data.artists : [])
      .map(x => String(x?.name || '').trim()).filter(Boolean).join(', ');
    const vinyl = Array.isArray(item.data?.formats) && item.data.formats.some(format =>
      [format?.name, ...(Array.isArray(format?.descriptions) ? format.descriptions : [])]
        .some(value => String(value || '').toLowerCase() === 'vinyl'));
    const image = (Array.isArray(item.data?.images) ? item.data.images : [])
      .map(x => safeImageURL(x?.uri)).find(Boolean);
    if (!path || !title || !artist || !vinyl || !image) return null;
    // Common Ground uses null for untracked, always-available stock; missing
    // stock information is not the same thing. 'available' is a date field.
    const offers = (Array.isArray(item.listings) ? item.listings : []).filter(listing => {
      const quantity = listing?.stock?.quantity;
      return listing?.preOrder === false && typeof listing.secondHand === 'boolean' &&
        (quantity === null || (Number.isInteger(quantity) && quantity > 0)) &&
        Number.isFinite(listing?.prices?.sale) && listing.prices.sale >= 0;
    }).sort((a, b) => a.prices.sale - b.prices.sale ||
      Number(a.secondHand) - Number(b.secondHand));
    if (!offers.length) return null;
    return { id, path, title, artist, image, price: offers[0].prices.sale,
      used: offers[0].secondHand === true, offerCount: offers.length };
  }
  function selectRows(body, ids = IDS) {
    if (body?.errors?.length || !Array.isArray(body?.data?.items)) throw Error('Common Ground item response invalid');
    const byId = new Map(body.data.items.map(item => [String(item?.id), normalize(item)]));
    return ids.map(id => byId.get(String(id))).filter(Boolean);
  }
  function sortRows(rows, key = 'curator') {
    const collator = new Intl.Collator('en-AU', { sensitivity: 'base', numeric: true });
    const compareText = (a, b) => collator.compare(a.artist, b.artist) ||
      collator.compare(a.title, b.title);
    return rows.map((row, index) => ({ row, index })).sort((a, b) => {
      if (key === 'artist') return compareText(a.row, b.row) || a.index - b.index;
      if (key === 'price-low') return a.row.price - b.row.price ||
        compareText(a.row, b.row) || a.index - b.index;
      if (key === 'price-high') return b.row.price - a.row.price ||
        compareText(a.row, b.row) || a.index - b.index;
      return a.index - b.index;
    }).map(entry => entry.row);
  }
  async function transport({ ids = IDS, signal } = {}) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 12000);
    const relay = () => timeout.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL('/graphql', window.location.origin), {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: QUERY, variables: { ids } }), signal: timeout.signal
      });
      if (!response.ok) throw Error('Common Ground item request failed');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', relay);
    }
  }

  // The homepage link is earned at runtime, not assumed by a theme flag: a
  // published Article must return the exact route and the explicit fallback
  // marker. If it is absent or the request fails, retain local Show all.
  async function verifyPage({ signal } = {}) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 5000);
    const relay = () => timeout.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL(PAGE_PATH, window.location.origin), {
        method: 'GET', credentials: 'same-origin', cache: 'no-store', signal: timeout.signal
      });
      if (!response.ok || new URL(response.url).origin !== window.location.origin ||
          new URL(response.url).pathname.replace(/\/+$/, '') !== PAGE_PATH ||
          !/text\/html/i.test(response.headers.get('content-type') || '')) return false;
      const html = await response.text();
      const article = new DOMParser().parseFromString(html, 'text/html');
      return Boolean(article.querySelector(`#${PAGE_ROOT_ID} [data-xt-essentials-fallback]`));
    } catch { return false; }
    finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', relay);
    }
  }

  function hatURI() {
    // Drawn as three small vector shapes and two pen lines. Inline in the
    // stylesheet so a hat never adds an image request or blocks the shelf.
    return 'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 58" aria-hidden="true">
        <path d="M11 37C17 22 27 12 45 7c5 5 10 10 18 14-9 1-15 6-18 17Z"
          fill="#bd332c" stroke="#572723" stroke-width="2" stroke-linejoin="round"/>
        <path d="M11 36c13 1 25 2 37-3 5 3 8 7 8 12-15-3-30-2-45 2-3-2-4-7 0-11Z"
          fill="#fff7ec" stroke="#572723" stroke-width="2" stroke-linejoin="round"/>
        <path d="M61 17c4-2 9 0 11 4 2 5-1 10-6 11-5 0-9-3-10-7-1-3 1-6 5-8Z"
          fill="#fff7ec" stroke="#572723" stroke-width="2"/>
        <path d="M22 29c6-7 13-12 20-15M16 42c12-2 24-2 33-3"
          fill="none" stroke="#e97967" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`);
  }
  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #article.homepage .block.collection.${HIDDEN_NATIVE}{display:none!important}
      #article.homepage .xt-essentials-loading{box-sizing:border-box;max-width:1200px;
        min-height:72px;margin:0 auto 48px;padding:16px 20px;color:#625c64;
        font:700 13px/1.4 Arial,sans-serif;letter-spacing:.06em}
      #${PAGE_ROOT_ID} .${HIDDEN_FALLBACK}{display:none!important}
      .xt-essentials{max-width:1200px;margin:0 auto 48px;padding:0 16px;color:#211c28}
      .xt-essentials.xt-essentials-page{margin-top:32px}
      .xt-essentials *{box-sizing:border-box}
      .xt-essentials [hidden]{display:none!important}
      .xt-essentials-head{display:flex;align-items:end;justify-content:space-between;gap:20px;
        border-top:1px solid #d9d5dc;padding-top:24px;margin-bottom:20px}
      .xt-essentials h2{margin:0;font:600 clamp(28px,3.2vw,44px)/1.1 Georgia,serif}
      .xt-essentials:not(.xt-essentials-page) .xt-essentials-head{
        align-items:center;gap:14px;border-top:0;padding-top:0;margin-bottom:14px}
      .xt-essentials:not(.xt-essentials-page) h2{
        font:700 16.8px/1.3 "Inter Google Font",Inter,Arial,sans-serif;
        letter-spacing:.055em;text-transform:uppercase;color:#6f6f6f}
      .xt-essentials-heading-link{color:inherit;text-decoration:none}
      .xt-essentials-heading-link:hover,.xt-essentials-heading-link:focus-visible{
        text-decoration:underline;text-underline-offset:3px}
      .xt-essentials-toggle{display:inline-flex;align-items:center;justify-content:center;
        border:1px solid #29213d;border-radius:99px;padding:10px 16px;text-decoration:none;
        background:white;color:#29213d;font:600 14px/1.2 Arial,sans-serif;cursor:pointer;min-height:44px}
      .xt-essentials-toggle:hover,.xt-essentials-toggle:focus-visible{background:#29213d;color:white}
      .xt-essentials:not(.xt-essentials-page) .xt-essentials-toggle{
        flex:none;min-height:34px;padding:7px 13px;border:0;background:#e6e4e3;color:#343038;
        font:600 12px/1.2 "Inter Google Font",Inter,Arial,sans-serif}
      .xt-essentials-controls{display:flex;align-items:end;justify-content:space-between;flex-wrap:wrap;
        gap:12px 20px;margin:0 0 18px}
      .xt-essentials-sort-label{display:block;font:600 13px/1.2 Arial,sans-serif;margin-bottom:5px}
      .xt-essentials-sort{min-width:195px;min-height:44px;border:1px solid #aaa3b1;border-radius:7px;
        background:#fff;color:#211c28;padding:8px;font:14px/1.2 Arial,sans-serif}
      .xt-essentials-view{display:flex;gap:6px}
      .xt-essentials-view button{min-height:44px;min-width:62px;border:1px solid #aaa3b1;
        border-radius:7px;background:#fff;color:#29213d;font:600 14px/1.2 Arial,sans-serif;cursor:pointer}
      .xt-essentials-view button[aria-pressed="true"]{background:#29213d;color:white;border-color:#29213d}
      .xt-essentials-list{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:24px 16px;
        list-style:none;margin:0;padding:0}
      .xt-essentials-card{min-width:0}
      .xt-essentials-link{display:block;color:inherit;text-decoration:none}
      .xt-essentials-link:hover .xt-essentials-title{text-decoration:underline}
      .xt-essentials-art{display:block;position:relative;aspect-ratio:1;background:#eee;border-radius:10px;overflow:visible}
      .xt-essentials-art img{width:100%;height:100%;object-fit:cover;display:block;border-radius:10px}
      #article.homepage .xt-essentials-card .xt-essentials-art,
      #${PAGE_ROOT_ID} .xt-essentials-card .xt-essentials-art{overflow:visible!important}
      #article.homepage .xt-essentials-card.xt-essentials-hat .xt-essentials-art::after,
      #${PAGE_ROOT_ID} .xt-essentials-card.xt-essentials-hat .xt-essentials-art::after{content:""!important;
        display:block!important;position:absolute;
        z-index:1;right:-3%;top:-10%;width:clamp(42px,34%,62px);aspect-ratio:76/58;
        pointer-events:none;background:url("${hatURI()}") center/contain no-repeat;
        filter:drop-shadow(0 1px 1px #0003)}
      .xt-essentials-price,.xt-essentials-artist,.xt-essentials-title,.xt-essentials-condition{display:block}
      .xt-essentials-price{font:700 16px/1.25 Arial,sans-serif;margin-top:9px}
      .xt-essentials-artist,.xt-essentials-title{font:14px/1.35 Arial,sans-serif;margin-top:5px}
      .xt-essentials-artist{font-weight:700}
      .xt-essentials-title{margin-top:2px;color:#504957}
      .xt-essentials-condition{font:12px/1.3 Arial,sans-serif;color:#645c69;margin-top:4px}
      .xt-essentials-list.xt-essentials-list-view{grid-template-columns:1fr;gap:0}
      .xt-essentials-list-view .xt-essentials-card{border-top:1px solid #e4e0e5;padding:10px 0}
      .xt-essentials-list-view .xt-essentials-link{display:grid;grid-template-columns:76px minmax(0,1fr) auto;
        grid-template-rows:auto auto auto;column-gap:15px;align-items:center}
      .xt-essentials-list-view .xt-essentials-art{grid-column:1;grid-row:1/span 3}
      .xt-essentials-list-view .xt-essentials-artist{grid-column:2;grid-row:1;margin:0}
      .xt-essentials-list-view .xt-essentials-title{grid-column:2;grid-row:2;margin:0}
      .xt-essentials-list-view .xt-essentials-condition{grid-column:2;grid-row:3;margin:0}
      .xt-essentials-list-view .xt-essentials-price{grid-column:3;grid-row:1/span 3;margin:0;white-space:nowrap}
      .xt-essentials-list-view .xt-essentials-hat .xt-essentials-art::after{width:34px}
      @media(max-width:1279px){.xt-essentials-list{grid-template-columns:repeat(5,minmax(0,1fr))}}
      @media(max-width:1099px){.xt-essentials-list{grid-template-columns:repeat(4,minmax(0,1fr))}}
      @media(max-width:760px){.xt-essentials-list{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:620px){.xt-essentials{padding:0 16px 0 20px;overflow:hidden}
        .xt-essentials-head{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;
          padding-right:20px;align-items:start}
        .xt-essentials h2{font-size:clamp(27px,7vw,32px)}
        .xt-essentials-toggle{justify-self:start}
        .xt-essentials:not(.xt-essentials-page) .xt-essentials-head{
          display:flex;align-items:center;padding-right:20px}
        #article.homepage .xt-essentials:not(.xt-essentials-page) h2{
          font-size:15.5px;line-height:1.3}
        .xt-essentials:not(.xt-essentials-page) .xt-essentials-toggle{min-height:44px}
        .xt-essentials-list{display:grid;grid-auto-flow:column;grid-template-columns:none;
          grid-auto-columns:minmax(150px,62vw);gap:14px;overflow-x:auto;overscroll-behavior-inline:contain;
          scroll-snap-type:x proximity;padding:0 20px 16px 0;-webkit-overflow-scrolling:touch}
        .xt-essentials-card{scroll-snap-align:start}
        .xt-essentials-list.xt-essentials-list-view{grid-auto-flow:row;grid-template-columns:1fr;
          grid-auto-columns:auto;overflow:visible;scroll-snap-type:none;padding:0 20px 0 0}
        .xt-essentials-list-view .xt-essentials-card{scroll-snap-align:none}
        .xt-essentials-list-view .xt-essentials-link{grid-template-columns:64px minmax(0,1fr);
          grid-template-rows:auto auto auto auto;column-gap:12px}
        .xt-essentials-list-view .xt-essentials-art{grid-row:1/span 4}
        .xt-essentials-list-view .xt-essentials-price{grid-column:2;grid-row:3;margin-top:4px}
        .xt-essentials-list-view .xt-essentials-condition{grid-column:2;grid-row:4}
      }`;
    (document.head || document.documentElement).appendChild(style);
  }
  function textNode(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = value;
    return node;
  }
  function buildShelf(rows, { fullPage = false, pageReady = false } = {}) {
    const section = document.createElement('section');
    section.className = 'xt-essentials' + (fullPage ? ' xt-essentials-page' : '');
    section.setAttribute('aria-labelledby', 'xt-essentials-title');
    const head = document.createElement('div');
    head.className = 'xt-essentials-head';
    const heading = textNode('h2', '', fullPage ? 'Browse the picks' : 'Christmas picks');
    heading.id = 'xt-essentials-title';
    if (!fullPage && pageReady) {
      heading.textContent = '';
      const headingLink = textNode('a', 'xt-essentials-heading-link', 'Christmas picks');
      headingLink.href = PAGE_PATH;
      heading.appendChild(headingLink);
    }
    head.appendChild(heading);
    const controls = document.createElement('div');
    controls.className = 'xt-essentials-controls';
    const sortGroup = document.createElement('div');
    const sortLabel = textNode('label', 'xt-essentials-sort-label', 'Sort Christmas picks');
    sortLabel.setAttribute('for', 'xt-essentials-sort');
    const sortSelect = document.createElement('select');
    sortSelect.id = 'xt-essentials-sort';
    sortSelect.className = 'xt-essentials-sort';
    for (const [value, text] of [
      ['curator', 'Curator order'], ['artist', 'Artist A–Z'],
      ['price-low', 'Price: low to high'], ['price-high', 'Price: high to low']
    ]) {
      const option = textNode('option', '', text);
      option.value = value;
      sortSelect.appendChild(option);
    }
    sortSelect.value = 'curator';
    sortGroup.appendChild(sortLabel);
    sortGroup.appendChild(sortSelect);
    controls.appendChild(sortGroup);
    const viewGroup = document.createElement('div');
    viewGroup.className = 'xt-essentials-view';
    viewGroup.setAttribute('role', 'group');
    viewGroup.setAttribute('aria-label', 'Christmas picks view');
    const gridButton = textNode('button', '', 'Grid');
    const listButton = textNode('button', '', 'List');
    for (const button of [gridButton, listButton]) {
      button.type = 'button';
      button.setAttribute('aria-controls', 'xt-essentials-list');
      viewGroup.appendChild(button);
    }
    controls.appendChild(viewGroup);
    const list = document.createElement('ul');
    list.id = 'xt-essentials-list';
    list.className = 'xt-essentials-list';
    const entries = [];
    let sortKey = 'curator', expanded = fullPage;
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'xt-essentials-toggle';
    toggle.setAttribute('aria-controls', 'xt-essentials-list');
    toggle.setAttribute('aria-expanded', 'false');
    let allLink = null;
    if (!fullPage && pageReady) {
      allLink = textNode('a', 'xt-essentials-toggle', 'See more');
      allLink.href = PAGE_PATH;
      head.appendChild(allLink);
    } else if (!fullPage) head.appendChild(toggle);
    function renderCards() {
      if (!fullPage && entries.length <= INITIAL_VISIBLE) expanded = false;
      const cardsById = new Map(entries.map(entry => [entry.row.id, entry.card]));
      sortRows(entries.map(entry => entry.row), sortKey).forEach((row, index) => {
        const card = cardsById.get(row.id);
        card.hidden = !expanded && index >= INITIAL_VISIBLE;
        list.appendChild(card); // move existing cards into the full sorted order
      });
      if (!fullPage && !pageReady) {
        toggle.hidden = entries.length <= INITIAL_VISIBLE;
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = expanded ? 'Show less' : 'See more';
      }
    }
    function setView(view) {
      list.className = 'xt-essentials-list' + (view === 'list' ? ' xt-essentials-list-view' : '');
      gridButton.setAttribute('aria-pressed', String(view === 'grid'));
      listButton.setAttribute('aria-pressed', String(view === 'list'));
    }
    sortSelect.addEventListener('change', () => {
      sortKey = sortSelect.value;
      renderCards();
    });
    gridButton.addEventListener('click', () => setView('grid'));
    listButton.addEventListener('click', () => setView('list'));
    toggle.addEventListener('click', () => { expanded = !expanded; renderCards(); });
    setView('grid');
    rows.forEach(row => {
      const card = document.createElement('li');
      card.className = 'xt-essentials-card xt-essentials-hat';
      const link = document.createElement('a');
      link.className = 'xt-essentials-link';
      link.href = row.path;
      const art = document.createElement('span');
      art.className = 'xt-essentials-art';
      const img = document.createElement('img');
      img.src = row.image; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      art.appendChild(img);
      link.appendChild(art);
      link.appendChild(textNode('span', 'xt-essentials-price',
        `${row.offerCount > 1 ? 'From ' : ''}A$${row.price.toFixed(2)}`));
      link.appendChild(textNode('span', 'xt-essentials-artist', row.artist));
      link.appendChild(textNode('span', 'xt-essentials-title', row.title));
      if (row.used) link.appendChild(textNode('span', 'xt-essentials-condition', 'Used'));
      card.appendChild(link);
      entries.push({ row, card });
      img.addEventListener('error', () => {
        // No browser-broken cover tile: pull it out of this presentation only.
        const index = entries.findIndex(entry => entry.card === card);
        if (index < 0) return;
        const focusWasInside = card.contains?.(document.activeElement);
        entries.splice(index, 1);
        card.remove();
        renderCards();
        if (focusWasInside) {
          const target = fullPage ? sortSelect : (allLink || (toggle.hidden ? heading : toggle));
          if (target === heading) heading.setAttribute('tabindex', '-1');
          target.focus();
        }
        if (entries.length < MIN_VALID) section.dispatchEvent(new Event('xt-essentials-too-few'));
      }, { once: true });
    });
    section.appendChild(head);
    if (fullPage) section.appendChild(controls);
    section.appendChild(list);
    renderCards();
    return section;
  }

  let active = null, scheduled = false, observer = null;
  function onHome() {
    return window.location.pathname.replace(/\/+$/, '') === '' &&
      Boolean(document.querySelector('#article.homepage'));
  }
  function findNative() {
    if (!onHome()) return null;
    return [...document.querySelectorAll('#article.homepage .block.collection')].find(block => {
      const href = block.querySelector('.header a.title[href]')?.getAttribute('href');
      try {
        const url = new URL(href, window.location.href);
        return url.origin === window.location.origin && url.pathname === NATIVE_2026_PATH;
      } catch { return false; }
    }) || null;
  }
  function findPageRoot() {
    if (window.location.pathname.replace(/\/+$/, '') !== PAGE_PATH) return null;
    const root = document.getElementById(PAGE_ROOT_ID);
    return root?.querySelector('[data-xt-essentials-fallback]') ? root : null;
  }
  function findContext() {
    const native = findNative();
    if (native) return { kind: 'home', node: native };
    const root = findPageRoot();
    return root ? { kind: 'page', node: root } : null;
  }
  function cleanup() {
    if (!active) return;
    active.controller.abort();
    active.loading?.remove();
    if (active.kind === 'home') active.node.classList.remove(HIDDEN_NATIVE, NATIVE_FALLBACK);
    else active.fallback?.classList.remove(HIDDEN_FALLBACK);
    active.shelf?.remove();
    active = null;
  }
  function revealFallback(state) {
    state.status = 'fallback';
    state.loading?.remove();
    if (state.kind === 'home') {
      state.node.classList.remove(HIDDEN_NATIVE);
      state.node.classList.add(NATIVE_FALLBACK);
    }
    else if (state.fallback) {
      state.fallback.textContent = FAILURE_TEXT;
      state.fallback.classList.remove(HIDDEN_FALLBACK);
    }
    state.shelf?.remove();
  }
  async function mount(context) {
    const { kind, node } = context;
    const fallback = kind === 'page' ? node.querySelector('[data-xt-essentials-fallback]') : null;
    const state = { kind, node, shelf: null, loading: null, fallback, status: 'loading',
      controller: new AbortController() };
    active = state;
    if (kind === 'home') {
      node.classList.remove(NATIVE_FALLBACK);
      const loading = textNode('div', 'xt-essentials-loading',
        'CHRISTMAS PICKS · CHECKING RECORDS');
      node.parentNode.insertBefore(loading, node);
      state.loading = loading;
      node.classList.add(HIDDEN_NATIVE);
    }
    if (fallback) {
      fallback.textContent = LOADING_TEXT;
      fallback.classList.remove(HIDDEN_FALLBACK);
    }
    try {
      const [body, pageReady] = await Promise.all([
        transport({ signal: state.controller.signal }),
        kind === 'home' ? verifyPage({ signal: state.controller.signal }) : Promise.resolve(false)
      ]);
      const rows = selectRows(body);
      const current = findContext();
      if (active !== state || current?.kind !== kind || current.node !== node) return;
      if (rows.length < MIN_VALID) { revealFallback(state); return; }
      if (kind === 'page' && !fallback) { revealFallback(state); return; }
      const shelf = buildShelf(rows, { fullPage: kind === 'page', pageReady });
      shelf.addEventListener('xt-essentials-too-few', () => {
        if (active !== state) return;
        revealFallback(state);
      });
      if (kind === 'home') node.parentNode.insertBefore(shelf, node);
      else node.insertBefore(shelf, fallback);
      state.shelf = shelf;
      if (kind === 'home') state.loading?.remove();
      else fallback.classList.add(HIDDEN_FALLBACK);
      state.status = 'ready';
      state.count = rows.length;
    } catch {
      if (active === state) revealFallback(state);
    }
  }
  function reconcile() {
    scheduled = false;
    const context = findContext();
    if (!context) { cleanup(); return; }
    if (active?.node === context.node && active?.kind === context.kind) {
      if (active.status !== 'ready' || active.shelf?.isConnected) return;
    }
    cleanup();
    mount(context);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(reconcile);
  }
  function start() {
    // Fail open if another version was already loaded on this page. Never
    // compete with a second loader to replace the same native block.
    if (window.CrosstalkEssentials) return;
    installStyle();
    observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
    window.addEventListener('pageshow', schedule);
    schedule();
    window.CrosstalkEssentials = Object.freeze({ version: VERSION, status: () => ({
      state: active?.status || 'inactive', route: active?.kind || 'none', count: active?.count || 0,
      nativeVisible: !active || active.kind !== 'home' ||
        !active.node.classList.contains(HIDDEN_NATIVE),
      fallbackVisible: !active || active.kind !== 'page' ||
        !active.fallback?.classList.contains(HIDDEN_FALLBACK)
    }) });
  }
  return { VERSION, IDS, QUERY, normalize, selectRows, sortRows, safeProductPath,
    safeImageURL, buildShelf, findNative, findPageRoot, verifyPage, start, transport };
});
