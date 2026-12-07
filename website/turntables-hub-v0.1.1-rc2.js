/* Crosstalk Turntables Article 9 — inactive-theme candidate.
 * Exact /turntables route only. Existing Article children remain in the DOM
 * and are hidden only after manufacturer images and the replacement view load.
 * Product URLs stay null until the native page/stock is independently checked.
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
  const VERSION = '0.1.1-rc2';
  const PATH = '/turntables', ROOT = 'article', OVERLAY = 'xt-turntables-overlay';
  const HIDDEN = 'xt-turntables-original-hidden', STYLE_ID = 'xt-turntables-overlay-style';
  const PRODUCTS = Object.freeze([
    {
      model: 'AT-LP60X', variant: 'AT-LP60X-BK', itemId: '6579971905', productPath: null,
      stockVerified: false,
      label: 'Our starter pick',
      lead: 'Fully automatic and easy to set up. We like how it sounds.',
      facts: ['33⅓ and 45 RPM', 'Integrated cartridge, replaceable stylus', 'Wired phono or line output'],
      image: 'https://www.audio-technica.com/media/converted/resized/640d2c4ddd1dd8ffdf97a31762d56bd7/1000x1000/catalog/product/a/t/at-lp60x_011x.webp',
      alt: 'Audio-Technica AT-LP60X black turntable',
      manufacturer: 'https://www.audio-technica.com/en-au/at-lp60x'
    },
    {
      model: 'AT-LPW40WN', variant: 'AT-LPW40WN', itemId: '1678247042', productPath: null,
      stockVerified: false,
      lead: 'Manual belt drive, carbon-fibre tonearm and simulated walnut veneer.',
      facts: ['33⅓ and 45 RPM', 'AT-VM95E cartridge', 'Switchable phono or line output'],
      image: 'https://www.audio-technica.com/media/converted/resized/5d64c040aa9fd6a5bbcf7b9814889977/1000x1000/catalog/product/a/t/at-lpw40wn_011x.webp',
      alt: 'Audio-Technica AT-LPW40WN turntable in walnut finish',
      manufacturer: 'https://www.audio-technica.com/en-au/at-lpw40wn'
    },
    {
      model: 'AT-LP120XBT-USB', variant: 'AT-LP120XBT-USB-BK', itemId: '1678248048',
      productPath: null, stockVerified: false,
      lead: 'Manual direct drive with Bluetooth output, USB and a switchable phono stage.',
      facts: ['33⅓, 45 and 78 RPM', 'AT-VM95E cartridge', 'Wired, Bluetooth or USB output'],
      image: 'https://www.audio-technica.com/media/converted/resized/03275ff551c7ad595f1b24c6689e9488/1000x1000/catalog/product/a/t/at-lp120xbt-usb_011x.webp',
      alt: 'Audio-Technica AT-LP120XBT-USB black turntable',
      manufacturer: 'https://www.audio-technica.com/en-au/at-lp120xbt-usb'
    }
  ]);
  const CSS = `
    #${ROOT} .${HIDDEN}{display:none!important}
    #${OVERLAY}{--xt-ink:#27213c;--xt-accent:#c7342d;--xt-line:#ddd9e0;
      max-width:1160px;margin:38px auto 80px;padding:0 20px;color:var(--xt-ink);
      font-family:Arial,Helvetica,sans-serif}
    #${OVERLAY} *{box-sizing:border-box}
    #${OVERLAY} .xt-tt-hero{display:grid;grid-template-columns:1.05fr .95fr;
      min-height:430px;overflow:hidden;border-radius:24px;background:#29223e;color:#fff}
    #${OVERLAY} .xt-tt-hero-copy{display:flex;flex-direction:column;justify-content:center;
      padding:clamp(30px,5vw,70px)}
    #${OVERLAY} .xt-tt-eyebrow{font-size:12px;line-height:1.4;font-weight:700;
      letter-spacing:.16em;text-transform:uppercase}
    #${OVERLAY} h1{margin:18px 0 20px;font:normal clamp(48px,6vw,82px)/1 Georgia,serif;
      letter-spacing:-.035em;color:inherit}
    #${OVERLAY} .xt-tt-hero p{max-width:34ch;margin:0;font-size:19px;line-height:1.5}
    #${OVERLAY} .xt-tt-hero-photo{display:flex;align-items:center;justify-content:center;
      padding:32px;background:linear-gradient(130deg,#625782,#b4abb8)}
    #${OVERLAY} .xt-tt-hero-photo img{display:block;width:min(100%,390px);height:auto;
      aspect-ratio:1;object-fit:contain;border-radius:14px;background:#f4f2ef;
      box-shadow:0 18px 45px #14102144}
    #${OVERLAY} .xt-tt-section-head{margin:55px 0 23px;padding-top:20px;
      border-top:1px solid var(--xt-line)}
    #${OVERLAY} .xt-tt-section-head::before{content:"";display:block;width:72px;height:4px;
      margin:-23px 0 25px;background:var(--xt-accent)}
    #${OVERLAY} h2{margin:0;font:normal clamp(32px,4vw,46px)/1.1 Georgia,serif}
    #${OVERLAY} .xt-tt-section-head p{margin:12px 0 0;color:#635e68;line-height:1.5}
    #${OVERLAY} .xt-tt-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
    #${OVERLAY} .xt-tt-card{display:flex;flex-direction:column;min-width:0;overflow:hidden;
      background:#fff;border:1px solid var(--xt-line);border-radius:16px}
    #${OVERLAY} .xt-tt-image{display:grid;place-items:center;aspect-ratio:1.12;
      padding:18px;background:#f4f2ef}
    #${OVERLAY} .xt-tt-image img{display:block;width:100%;height:100%;object-fit:contain}
    #${OVERLAY} .xt-tt-card-content{display:flex;flex:1;flex-direction:column;padding:23px}
    #${OVERLAY} .xt-tt-label{align-self:flex-start;margin:0 0 12px;padding:5px 8px;
      border:1px solid var(--xt-accent);color:var(--xt-accent);font:700 11px/1 Arial,sans-serif;
      letter-spacing:.08em;text-transform:uppercase}
    #${OVERLAY} .xt-tt-model{margin:0 0 11px;font:normal 29px/1.1 Georgia,serif}
    #${OVERLAY} .xt-tt-card p{margin:0 0 16px;line-height:1.5}
    #${OVERLAY} .xt-tt-facts{list-style:none;margin:0 0 20px;padding:0;border-top:1px solid var(--xt-line)}
    #${OVERLAY} .xt-tt-facts li{padding:9px 0;border-bottom:1px solid var(--xt-line);
      font-size:14px;line-height:1.35}
    #${OVERLAY} .xt-tt-actions{margin-top:auto}
    #${OVERLAY} .xt-tt-pending{display:block;margin-bottom:12px;padding:12px 14px;
      border-radius:8px;background:#f2f0f4;color:#514a5a;font-size:14px;font-weight:700}
    #${OVERLAY} .xt-tt-shop{display:block;margin-bottom:12px;padding:13px 16px;
      border-radius:8px;background:var(--xt-ink);color:#fff;text-align:center;text-decoration:none;
      font-size:15px;font-weight:700}
    #${OVERLAY} .xt-tt-shop:hover,#${OVERLAY} .xt-tt-shop:focus-visible{
      background:#493c6e;outline:2px solid var(--xt-accent);outline-offset:2px}
    #${OVERLAY} .xt-tt-source{color:var(--xt-ink);font-size:14px;text-underline-offset:3px}
    #${OVERLAY} .xt-tt-source:focus-visible{outline:2px solid var(--xt-accent);outline-offset:4px}
    #${OVERLAY} .xt-tt-note{margin:26px 0 0;padding:19px 22px;background:#f4f2f6;
      border-left:4px solid var(--xt-accent);line-height:1.55}
    @media(max-width:850px){#${OVERLAY} .xt-tt-grid{grid-template-columns:1fr 1fr}}
    @media(max-width:680px){#${OVERLAY}{margin:20px auto 55px;padding:0 16px}
      #${OVERLAY} .xt-tt-hero{grid-template-columns:1fr;min-height:0;border-radius:17px}
      #${OVERLAY} .xt-tt-hero-copy{padding:36px 27px}
      #${OVERLAY} .xt-tt-hero p{font-size:17px}
      #${OVERLAY} .xt-tt-hero-photo{padding:20px}
      #${OVERLAY} .xt-tt-hero-photo img{width:min(100%,310px)}
      #${OVERLAY} .xt-tt-grid{grid-template-columns:1fr}
      #${OVERLAY} .xt-tt-section-head{margin-top:42px}}
  `;
  function productPath(product) {
    if (!product.stockVerified || !product.itemId || !product.productPath) return null;
    try {
      const url = new URL(product.productPath, window.location.origin);
      const match = url.pathname.match(/^\/(?:product|release)\/(\d+)(?:\/[^?#]*)?\/?$/i);
      return url.origin === window.location.origin && !url.username && !url.password &&
        !url.search && !url.hash && match?.[1] === product.itemId ? url.pathname : null;
    } catch { return null; }
  }
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function append(parent, ...children) { children.forEach(child => parent.appendChild(child)); return parent; }
  function image(product) {
    const img = node('img'); img.src = product.image; img.alt = product.alt;
    img.width = 1000; img.height = 1000; img.decoding = 'async'; img.loading = 'eager';
    return img;
  }
  function build(productList = PRODUCTS) {
    const root = node('div'); root.id = OVERLAY;
    root.setAttribute('data-xt-turntables-version', VERSION);
    const hero = node('header', 'xt-tt-hero');
    const heroCopy = node('div', 'xt-tt-hero-copy');
    append(heroCopy, node('span', 'xt-tt-eyebrow', 'Crosstalk Records / Hi-fi'),
      node('h1', '', 'Turntables'),
      node('p', '', 'Three Audio-Technica models: fully automatic, manual belt drive and manual direct drive.'));
    const heroPhoto = append(node('div', 'xt-tt-hero-photo'), image(productList[1]));
    append(hero, heroCopy, heroPhoto);
    const section = node('section'); section.setAttribute('aria-labelledby', 'xt-tt-models-title');
    const sectionHead = node('div', 'xt-tt-section-head');
    const title = node('h2', '', 'The models'); title.id = 'xt-tt-models-title';
    append(sectionHead, title, node('p', '',
      'Compare the models below. Ask us about current availability.'));
    const grid = node('div', 'xt-tt-grid');
    for (const product of productList) {
      const card = node('article', 'xt-tt-card');
      card.setAttribute('data-model', product.variant);
      const content = node('div', 'xt-tt-card-content');
      const facts = node('ul', 'xt-tt-facts');
      product.facts.forEach(fact => facts.appendChild(node('li', '', fact)));
      const actions = node('div', 'xt-tt-actions');
      const path = productPath(product);
      if (path) {
        const shop = node('a', 'xt-tt-shop', 'View product'); shop.href = path;
        actions.appendChild(shop);
      } else actions.appendChild(node('span', 'xt-tt-pending', 'Ask us about this model'));
      const source = node('a', 'xt-tt-source', 'Manufacturer specifications');
      source.href = product.manufacturer;
      source.setAttribute('aria-label', `${product.model} manufacturer specifications`);
      actions.appendChild(source);
      if (product.label) content.appendChild(node('span', 'xt-tt-label', product.label));
      append(content, node('h3', 'xt-tt-model', product.model), node('p', '', product.lead), facts, actions);
      append(card, append(node('div', 'xt-tt-image'), image(product)), content);
      grid.appendChild(card);
    }
    append(section, sectionHead, grid);
    append(root, hero, section, node('p', 'xt-tt-note',
      'Visit Crosstalk Records at 155 Norton Street, Leichhardt if you would like to talk through a setup.'));
    return root;
  }
  function preflight(urls, timeoutMs = 8000) {
    return Promise.all([...new Set(urls)].map(url => new Promise((resolve, reject) => {
      const probe = new Image();
      const timer = setTimeout(() => { probe.onload = probe.onerror = null; reject(Error('image timeout')); }, timeoutMs);
      probe.onload = () => { clearTimeout(timer); resolve(); };
      probe.onerror = () => { clearTimeout(timer); reject(Error('image unavailable')); };
      probe.src = url;
    })));
  }
  let active = null, scheduled = false;
  function routeRoot() {
    if (window.location.pathname.replace(/\/+$/, '') !== PATH) return null;
    const root = document.getElementById(ROOT);
    return root?.classList.contains('turntables') && root.children.length ? root : null;
  }
  function restore(state) {
    state?.originals.forEach(child => child.classList.remove(HIDDEN));
    state?.overlay?.remove();
  }
  function cleanup() { if (active) { restore(active); active = null; } }
  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = node('style'); style.id = STYLE_ID; style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }
  async function mount(root) {
    const state = { root, originals: [], overlay: null, status: 'loading' };
    active = state;
    try {
      await preflight(PRODUCTS.map(product => product.image));
      if (active !== state || routeRoot() !== root) return;
      const overlay = build();
      const originals = [...root.children];
      state.overlay = overlay;
      state.originals = originals;
      overlay.querySelectorAll('img').forEach(img => img.addEventListener('error', () => {
        if (active === state) { restore(state); state.status = 'fallback'; }
      }, { once: true }));
      // Avoid a second page heading or stale Collection. The original nodes
      // remain untouched and immediately return if the overlay fails.
      root.insertBefore(overlay, originals[0]);
      originals.forEach(child => child.classList.add(HIDDEN));
      state.status = 'ready';
    } catch {
      if (active === state) { restore(state); state.status = 'fallback'; }
    }
  }
  function reconcile() {
    scheduled = false;
    const root = routeRoot();
    if (!root) { cleanup(); return; }
    if (active?.root === root) {
      if (active.status !== 'ready') return;
      if (active.overlay?.isConnected) {
        // Common Ground can append a fresh Article row without replacing the
        // whole route. Keep it as fallback, but do not show two page bodies.
        for (const child of root.children) {
          if (child === active.overlay || active.originals.includes(child)) continue;
          active.originals.push(child); child.classList.add(HIDDEN);
        }
        return;
      }
    }
    cleanup(); mount(root);
  }
  function schedule() { if (!scheduled) { scheduled = true; queueMicrotask(reconcile); } }
  function start() {
    if (window.CrosstalkTurntables) return;
    installStyle();
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
    window.addEventListener('pageshow', schedule);
    schedule();
    window.CrosstalkTurntables = Object.freeze({ version: VERSION, status: () => ({
      state: active?.status || 'inactive', originalVisible: !active?.originals.some(child =>
        child.classList.contains(HIDDEN))
    }) });
  }
  return { VERSION, PRODUCTS, CSS, productPath, build, preflight, routeRoot, start };
});
