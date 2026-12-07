/* Crosstalk homepage Turntables route card — inactive-theme candidate.
 * Fail closed: a manual rendered-hub inspection must prove three native
 * product links in the overlay. A plain GET only proves the old Article route
 * exists, so it is never treated as proof that the overlay is shoppable.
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
  const VERSION = '0.1.2-rc3', CARD_ID = 'xt-turntables-home-card';
  const STYLE_ID = 'xt-turntables-home-style', HUB_PATH = '/turntables';
  const EXPECTED_HUB_VERSION = '0.1.1-rc2';
  const PHOTO = 'https://www.audio-technica.com/media/converted/resized/5d64c040aa9fd6a5bbcf7b9814889977/1000x1000/catalog/product/a/t/at-lpw40wn_011x.webp';
  // These values deliberately remain off/null until product listing checks.
  const ENABLED = false;
  const PRODUCT_ROUTES = Object.freeze([
    { id: '6579971905', path: null },
    { id: '1678247042', path: null },
    { id: '1678248048', path: null }
  ]);
  // Fill only after verifyRenderedHub(document, PRODUCT_ROUTES) passes in the
  // inactive theme AND the same checks pass following hub activation.
  const HUB_PROOF = Object.freeze({ overlayVersion: null, linkedPaths: Object.freeze([]) });
  const CSS = [
    '#xt-turntables-home-card{display:grid;grid-template-columns:1.4fr .6fr;gap:28px;',
    'max-width:1200px;margin:34px auto 48px;padding:32px 38px;border-radius:20px;',
    'background:#29223e;color:#fff;font-family:Arial,Helvetica,sans-serif}',
    '#xt-turntables-home-card *{box-sizing:border-box}',
    '#xt-turntables-home-card .xt-tt-home-copy{display:flex;flex-direction:column;align-items:flex-start;justify-content:center}',
    '#xt-turntables-home-card .xt-tt-home-eyebrow{font:700 12px/1.4 Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase}',
    '#xt-turntables-home-card h2{margin:12px 0;font:normal clamp(34px,4vw,52px)/1.05 Georgia,serif;color:#fff}',
    '#xt-turntables-home-card p{margin:0 0 22px;max-width:52ch;font-size:16px;line-height:1.5}',
    '#xt-turntables-home-card a{display:inline-flex;align-items:center;min-height:44px;padding:12px 20px;',
    'border-radius:99px;background:#fff;color:#29223e;text-decoration:none;font-weight:700}',
    '#xt-turntables-home-card a:hover,#xt-turntables-home-card a:focus-visible{background:#eee9f5;',
    'outline:2px solid #c7342d;outline-offset:3px}',
    '#xt-turntables-home-card .xt-tt-home-photo{display:grid;place-items:center;min-height:200px}',
    '#xt-turntables-home-card img{display:block;width:min(100%,220px);height:auto;aspect-ratio:1;',
    'object-fit:contain;border-radius:12px;background:#f4f2ef}',
    '@media(max-width:620px){#xt-turntables-home-card{grid-template-columns:1fr;margin:28px 16px;',
    'padding:26px 24px;gap:16px}#xt-turntables-home-card .xt-tt-home-photo{min-height:0}',
    '#xt-turntables-home-card img{width:min(100%,190px)}}'
  ].join('');
  function safeProductPath(value, id) {
    if (!value || !/^\d+$/.test(id)) return null;
    try {
      const url = new URL(value, window.location.origin);
      const match = url.pathname.match(/^\/(?:product|item|release)\/(\d+)(?:\/[^?#]*)?\/?$/i);
      return url.origin === window.location.origin && !url.username && !url.password &&
        !url.search && !url.hash && match?.[1] === id ? url.pathname : null;
    } catch { return null; }
  }
  function gate(ready = ENABLED, routes = PRODUCT_ROUTES, proof = HUB_PROOF) {
    return ready === true && proof?.overlayVersion === EXPECTED_HUB_VERSION &&
      window.CrosstalkTurntables?.version === EXPECTED_HUB_VERSION &&
      Array.isArray(proof.linkedPaths) && proof.linkedPaths.length === 3 &&
      routes.length === 3 &&
      new Set(routes.map(item => item.id)).size === 3 &&
      routes.every((item, index) =>
        safeProductPath(item.path, item.id) &&
        safeProductPath(proof.linkedPaths[index], item.id) ===
          safeProductPath(item.path, item.id));
  }
  function verifyRenderedHub(doc, routes = PRODUCT_ROUTES) {
    try {
      const runtime = doc.defaultView?.CrosstalkTurntables;
      if (runtime?.version !== EXPECTED_HUB_VERSION ||
          runtime.status()?.state !== 'ready' || routes.length !== 3) return false;
      const overlay = doc.querySelector('#article.turntables #xt-turntables-overlay');
      if (overlay?.getAttribute('data-xt-turntables-version') !== EXPECTED_HUB_VERSION) return false;
      const cards = [...(overlay?.querySelectorAll('.xt-tt-card') || [])];
      if (cards.length !== 3) return false;
      return cards.every((card, index) => {
        const link = card.querySelector('a.xt-tt-shop[href]');
        const expected = safeProductPath(routes[index].path, routes[index].id);
        return Boolean(link && expected &&
          safeProductPath(link.getAttribute('href'), routes[index].id) === expected);
      });
    } catch { return false; }
  }
  async function verifyHubRoute(signal) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 5000);
    const relay = () => timeout.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL(HUB_PATH, window.location.origin), {
        method: 'GET', credentials: 'same-origin', cache: 'no-store', signal: timeout.signal
      });
      if (!response.ok || new URL(response.url).origin !== window.location.origin ||
          new URL(response.url).pathname.replace(/\/+$/, '') !== HUB_PATH ||
          !/text\/html/i.test(response.headers.get('content-type') || '')) return false;
      const html = await response.text();
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      return Boolean(parsed.querySelector('#article.turntables'));
    } catch { return false; }
    finally { clearTimeout(timer); signal?.removeEventListener('abort', relay); }
  }
  function preflightPhoto() {
    return new Promise((resolve, reject) => {
      const probe = new Image();
      const timer = setTimeout(() => { probe.onload = probe.onerror = null; reject(Error('photo timeout')); }, 5000);
      probe.onload = () => { clearTimeout(timer); resolve(); };
      probe.onerror = () => { clearTimeout(timer); reject(Error('photo unavailable')); };
      probe.src = PHOTO;
    });
  }
  function node(tag, className, value) {
    const el = document.createElement(tag); if (className) el.className = className;
    if (value !== undefined) el.textContent = value; return el;
  }
  function buildCard() {
    const card = node('section'); card.id = CARD_ID;
    card.setAttribute('aria-labelledby', 'xt-turntables-home-title');
    const copy = node('div', 'xt-tt-home-copy');
    copy.appendChild(node('span', 'xt-tt-home-eyebrow', 'Crosstalk Records / Hi-fi'));
    const title = node('h2', '', 'Turntables'); title.id = 'xt-turntables-home-title';
    copy.appendChild(title);
    copy.appendChild(node('p', '', 'Audio-Technica turntables: fully automatic, manual belt drive and manual direct drive.'));
    const link = node('a', '', 'View turntables'); link.href = HUB_PATH;
    copy.appendChild(link);
    const photo = node('div', 'xt-tt-home-photo'), img = node('img');
    img.src = PHOTO; img.alt = 'Audio-Technica AT-LPW40WN turntable in walnut finish';
    img.width = 1000; img.height = 1000; img.loading = 'eager';
    photo.appendChild(img);
    card.appendChild(copy); card.appendChild(photo);
    return card;
  }
  function findAnchor() {
    if (window.location.pathname.replace(/\/+$/, '') !== '') return null;
    const home = document.querySelector('#article.homepage');
    return home?.querySelector('.block.collection') || null;
  }
  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = node('style'); style.id = STYLE_ID; style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }
  let active = null, scheduled = false, readyGate = ENABLED,
    routesGate = PRODUCT_ROUTES, proofGate = HUB_PROOF;
  function cleanup() {
    active?.controller.abort(); active?.card?.remove(); active = null;
  }
  async function mount(anchor) {
    const state = { anchor, controller: new AbortController(), card: null, status: 'checking' };
    active = state;
    try {
      const [hubReady] = await Promise.all([verifyHubRoute(state.controller.signal), preflightPhoto()]);
      if (active !== state || findAnchor() !== anchor) return;
      if (!hubReady) { state.status = 'fallback'; return; }
      const card = buildCard();
      card.querySelector('img').addEventListener('error', () => {
        if (active === state) { card.remove(); state.status = 'fallback'; }
      }, { once: true });
      anchor.parentNode.insertBefore(card, anchor);
      state.card = card; state.status = 'ready';
    } catch { if (active === state) state.status = 'fallback'; }
  }
  function reconcile() {
    scheduled = false;
    const anchor = gate(readyGate, routesGate, proofGate) ? findAnchor() : null;
    if (!anchor) { cleanup(); return; }
    if (active?.anchor === anchor) {
      if (active.status !== 'ready' || active.card?.isConnected) return;
    }
    cleanup(); mount(anchor);
  }
  function schedule() { if (!scheduled) { scheduled = true; queueMicrotask(reconcile); } }
  function start({ ready = ENABLED, routes = PRODUCT_ROUTES, proof = HUB_PROOF } = {}) {
    if (window.CrosstalkTurntablesHome) return;
    readyGate = ready; routesGate = routes; proofGate = proof;
    installStyle();
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule); window.addEventListener('pageshow', schedule);
    schedule();
    window.CrosstalkTurntablesHome = Object.freeze({ version: VERSION,
      status: () => ({ state: active?.status || 'dormant', visible: Boolean(active?.card?.isConnected) }),
      verifyRenderedHub: () => verifyRenderedHub(document, routesGate) });
  }
  return { VERSION, PRODUCT_ROUTES, CSS, safeProductPath, gate, verifyHubRoute,
    verifyRenderedHub, buildCard, findAnchor, start };
});
