/* Crosstalk homepage link to the Turntables information Article.
 * Review candidate only. Leave ENABLED/proof off until the actual rendered
 * /turntables hub passes verifyRenderedHub in the target Common Ground theme.
 * This card never links to an individual product or makes a stock claim.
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
  const VERSION = '0.1.0-rc1';
  const HUB_VERSION = '0.1.1-rc2';
  const PATH = '/turntables', ID = 'xt-turntables-home-info';
  const STYLE_ID = 'xt-turntables-home-info-style';
  const ENABLED = false;
  const HUB_PROOF = Object.freeze({ overlayVersion: null, inspected: false });
  const CSS = `
    #${ID}{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;
      gap:26px;max-width:1200px;margin:28px auto 45px;padding:26px 30px;
      border:1px solid #ddd9e0;border-left:5px solid #c7342d;border-radius:12px;
      background:#f7f5f7;color:#27213c;font-family:Arial,Helvetica,sans-serif}
    #${ID} *{box-sizing:border-box}
    #${ID} .xt-tt-home-kicker{font-size:11px;font-weight:700;line-height:1.4;
      letter-spacing:.13em;text-transform:uppercase}
    #${ID} h2{margin:8px 0 6px;color:inherit;font:normal clamp(28px,3vw,38px)/1.1 Georgia,serif}
    #${ID} p{margin:0;line-height:1.45;font-size:15px}
    #${ID} a{display:inline-flex;align-items:center;justify-content:center;
      flex:none;min-height:44px;padding:11px 19px;border-radius:99px;
      background:#29223e;color:#fff;text-decoration:none;font-size:15px;font-weight:700}
    #${ID} a:hover{background:#493c6e}
    #${ID} a:focus-visible{outline:3px solid #c7342d;outline-offset:3px}
    @media(max-width:680px){#${ID}{display:block;margin:24px 16px 38px;padding:22px}
      #${ID} a{margin-top:18px;width:100%}}
  `;
  function gate(enabled = ENABLED, proof = HUB_PROOF) {
    return enabled === true && proof?.inspected === true &&
      proof?.overlayVersion === HUB_VERSION &&
      window.CrosstalkTurntables?.version === HUB_VERSION;
  }
  // Run on the rendered /turntables page in the intended theme. A network GET
  // alone cannot prove that its JavaScript overlay loaded or its images worked.
  function verifyRenderedHub(doc = document) {
    try {
      const runtime = doc.defaultView?.CrosstalkTurntables;
      if (runtime?.version !== HUB_VERSION || runtime.status()?.state !== 'ready') return false;
      const overlay = doc.querySelector('#article.turntables #xt-turntables-overlay');
      if (overlay?.getAttribute('data-xt-turntables-version') !== HUB_VERSION) return false;
      const cards = [...overlay.querySelectorAll('.xt-tt-card')];
      return cards.length === 3 && cards.every(card =>
        card.querySelector('a.xt-tt-source[href]') &&
        !card.querySelector('a.xt-tt-shop[href]'));
    } catch { return false; }
  }
  async function verifyHubRoute(signal) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const relay = () => controller.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL(PATH, window.location.origin), {
        method: 'GET', credentials: 'same-origin', cache: 'no-store', signal: controller.signal
      });
      const url = new URL(response.url);
      if (!response.ok || url.origin !== window.location.origin ||
          url.pathname.replace(/\/+$/, '') !== PATH ||
          !/text\/html/i.test(response.headers.get('content-type') || '')) return false;
      const parsed = new DOMParser().parseFromString(await response.text(), 'text/html');
      return Boolean(parsed.querySelector('#article.turntables'));
    } catch { return false; }
    finally { clearTimeout(timer); signal?.removeEventListener('abort', relay); }
  }
  function node(tag, className, value) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  }
  function buildCard() {
    const card = node('section'); card.id = ID;
    card.setAttribute('aria-labelledby', 'xt-turntables-home-info-title');
    const copy = node('div');
    copy.appendChild(node('span', 'xt-tt-home-kicker', 'Crosstalk Records / Hi-fi'));
    const title = node('h2', '', 'Turntables'); title.id = 'xt-turntables-home-info-title';
    copy.appendChild(title);
    copy.appendChild(node('p', '', 'Compare three Audio-Technica models and their features.'));
    const link = node('a', '', 'View turntables'); link.href = PATH;
    card.appendChild(copy); card.appendChild(link);
    return card;
  }
  function findAnchor() {
    if (window.location.pathname.replace(/\/+$/, '') !== '') return null;
    return document.querySelector('#article.homepage')?.querySelector('.block.collection') || null;
  }
  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = node('style'); style.id = STYLE_ID; style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }
  let active = null, scheduled = false, enabledGate = ENABLED, proofGate = HUB_PROOF;
  function cleanup() { active?.controller.abort(); active?.card?.remove(); active = null; }
  async function mount(anchor) {
    const state = { anchor, controller: new AbortController(), card: null, status: 'checking' };
    active = state;
    const ready = await verifyHubRoute(state.controller.signal);
    if (active !== state || findAnchor() !== anchor) return;
    if (!ready) { state.status = 'fallback'; return; }
    const card = buildCard();
    anchor.parentNode.insertBefore(card, anchor);
    state.card = card; state.status = 'ready';
  }
  function reconcile() {
    scheduled = false;
    const anchor = gate(enabledGate, proofGate) ? findAnchor() : null;
    if (!anchor) { cleanup(); return; }
    if (active?.anchor === anchor && (active.status !== 'ready' || active.card?.isConnected)) return;
    cleanup(); installStyle(); mount(anchor);
  }
  function schedule() { if (!scheduled) { scheduled = true; queueMicrotask(reconcile); } }
  function start({ enabled = ENABLED, proof = HUB_PROOF } = {}) {
    if (window.CrosstalkTurntablesHomeInfo) return;
    enabledGate = enabled; proofGate = proof;
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
    window.addEventListener('pageshow', schedule);
    schedule();
    window.CrosstalkTurntablesHomeInfo = Object.freeze({ version: VERSION,
      status: () => ({ state: active?.status || 'dormant', visible: Boolean(active?.card?.isConnected) }),
      verifyRenderedHub: doc => verifyRenderedHub(doc || document) });
  }
  return { VERSION, HUB_VERSION, CSS, gate, verifyRenderedHub, verifyHubRoute, buildCard, findAnchor, start };
});
