/* Crosstalk Audio-Technica product guides — inactive-theme candidate.
 * Dormant until each exact public path and its two-shell ProductItem DOM are
 * checked. Appends after both native shells inside #item; never moves either.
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
  const GUIDE_ID = 'xt-at-product-guide', STYLE_ID = 'xt-at-product-guide-style';
  // Fill path and set domVerified only after that exact public ProductItem page
  // is inspected. These three draft pages currently return 404.
  const MODELS = Object.freeze([
    {
      id: '6579971905', model: 'AT-LP60X', variant: 'black', recommendation: 'Our starter pick',
      path: null, domVerified: false,
      intro: 'Fully automatic belt drive, with a die-cast aluminium platter and a switchable phono stage for a straightforward wired setup.',
      facts: ['33⅓ and 45 RPM', 'Die-cast aluminium platter',
        'Integrated Dual Magnet cartridge', 'Replaceable ATN3600L stylus'],
      connection: 'Use LINE with powered speakers or an amplifier’s line input. Use PHONO with a suitable phono input.',
      source: 'https://www.audio-technica.com/en-au/at-lp60x'
    },
    {
      id: '1678247042', model: 'AT-LPW40WN', variant: 'simulated walnut veneer',
      path: null, domVerified: false,
      intro: 'A fully manual belt-drive turntable with a speed-sensor motor and carbon-fibre tonearm.',
      facts: ['33⅓ and 45 RPM', 'AT-VM95E cartridge',
        'Switchable phono/line output', 'Simulated walnut veneer over MDF'],
      connection: 'Its switchable phono stage connects to a phono input or, in LINE mode, a powered speaker or line input.',
      source: 'https://www.audio-technica.com/en-au/at-lpw40wn'
    },
    {
      id: '1678248048', model: 'AT-LP120XBT-USB', variant: 'black',
      path: null, domVerified: false,
      intro: 'A fully manual direct-drive turntable with Bluetooth output, USB and a switchable phono stage.',
      facts: ['33⅓, 45 and 78 RPM', 'AT-VM95E cartridge',
        'Wired RCA and Bluetooth output', 'USB computer connection'],
      connection: 'Use RCA with the appropriate PHONO/LINE setting, Bluetooth with a compatible receiving device, or USB with a computer. Ask about the correct stylus before playing shellac 78s.',
      source: 'https://www.audio-technica.com/en-au/at-lp120xbt-usb'
    }
  ]);
  const CSS = [
    '#xt-at-product-guide{--ink:#27213c;--accent:#c7342d;--line:#ddd9e0;',
    'grid-column:1/-1;width:calc(100% - 32px);max-width:980px;margin:40px auto;',
    'padding:28px 30px 32px;color:var(--ink);',
    'background:#f7f6f8;border-top:4px solid var(--accent);border-radius:0 0 16px 16px;',
    'font-family:Arial,Helvetica,sans-serif}',
    '#xt-at-product-guide *{box-sizing:border-box}',
    '#xt-at-product-guide .xt-at-eyebrow{font:700 12px/1.4 Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase}',
    '#xt-at-product-guide h2{margin:12px 0 14px;font:normal clamp(30px,3.5vw,44px)/1.1 Georgia,serif;color:var(--ink)}',
    '#xt-at-product-guide .xt-at-pick{display:inline-block;margin:0 0 15px;padding:7px 11px;',
    'border:1px solid var(--accent);border-radius:99px;font:700 12px/1.25 Arial,sans-serif}',
    '#xt-at-product-guide p{margin:0 0 18px;max-width:68ch;line-height:1.55}',
    '#xt-at-product-guide .xt-at-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 22px;',
    'list-style:none;margin:0 0 24px;padding:0;border-top:1px solid var(--line)}',
    '#xt-at-product-guide .xt-at-facts li{padding:10px 0;border-bottom:1px solid var(--line);line-height:1.4}',
    '#xt-at-product-guide h3{margin:0 0 10px;font:700 16px/1.3 Arial,sans-serif}',
    '#xt-at-product-guide .xt-at-source{color:var(--ink);font-size:14px;text-underline-offset:3px}',
    '@media(max-width:620px){#xt-at-product-guide{margin:30px 16px;padding:22px 20px}',
    '#xt-at-product-guide .xt-at-facts{grid-template-columns:1fr}}'
  ].join('');
  function exactPath(path, id) {
    if (!path || !/^\d+$/.test(id)) return null;
    try {
      const url = new URL(path, window.location.origin);
      const match = url.pathname.match(/^\/(?:product|item|release)\/(\d+)(?:\/[^?#]*)?\/?$/i);
      if (url.origin !== window.location.origin || url.username || url.password ||
          url.search || url.hash || match?.[1] !== id) return null;
      return url.pathname.replace(/\/+$/, '');
    } catch { return null; }
  }
  function titleMatches(text, model) {
    const normalized = value => ' ' + String(value).toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim() + ' ';
    const title = normalized(text);
    if (!title.includes(normalized(model))) return false;
    // LP60XBT is a different model even when a hyphen separates the suffix.
    if (model === 'AT-LP60X' && / AT LP60X (?:BT|USB)(?: |$)/.test(title)) return false;
    return true;
  }
  function findTarget(configs = MODELS) {
    const path = window.location.pathname.replace(/\/+$/, '');
    const config = configs.find(item => item.path && exactPath(item.path, item.id) === path);
    if (!config?.domVerified) return null;
    try {
      const root = document.querySelector('#item');
      if (!root?.parentElement) return null;
      const titles = [...root.querySelectorAll('.title h2')];
      const buttons = [...root.querySelectorAll(
        '.buyButton.itemButton[data-testid="item-add-to-basket-button"]'
      )];
      // Account-specific ProductItem markup renders a hidden mobile shell and
      // a visible desktop shell together. Require both, without selecting one
      // by visibility or mounting inside either shell.
      if (titles.length !== 2 || buttons.length !== 2 ||
          !titles.every(title => titleMatches(title.textContent, config.model))) return null;
      return { config, root, titles, buttons };
    } catch { return null; }
  }
  function node(tag, className, value) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  }
  function buildGuide(config) {
    const section = node('section'); section.id = GUIDE_ID;
    section.setAttribute('aria-labelledby', 'xt-at-model-heading');
    section.appendChild(node('span', 'xt-at-eyebrow', 'Audio-Technica / Model guide'));
    const heading = node('h2', '', config.model); heading.id = 'xt-at-model-heading';
    section.appendChild(heading);
    if (config.recommendation) section.appendChild(node('span', 'xt-at-pick', config.recommendation));
    section.appendChild(node('p', '', config.intro));
    const facts = node('ul', 'xt-at-facts');
    config.facts.forEach(fact => facts.appendChild(node('li', '', fact)));
    section.appendChild(facts);
    section.appendChild(node('h3', '', 'Connecting it'));
    section.appendChild(node('p', '', config.connection));
    const source = node('a', 'xt-at-source', 'Manufacturer specifications');
    source.href = config.source; section.appendChild(source);
    return section;
  }
  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = node('style'); style.id = STYLE_ID; style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }
  function mountTarget(target) {
    const guide = buildGuide(target.config);
    target.root.appendChild(guide);
    return guide;
  }
  let active = null, scheduled = false;
  function cleanup() { active?.guide.remove(); active = null; }
  function reconcile() {
    scheduled = false;
    const target = findTarget();
    if (!target) { cleanup(); return; }
    if (active?.root === target.root && active.guide.isConnected) return;
    cleanup();
    try {
      const guide = mountTarget(target);
      active = { guide, root: target.root, id: target.config.id };
    } catch { cleanup(); }
  }
  function schedule() { if (!scheduled) { scheduled = true; queueMicrotask(reconcile); } }
  function start() {
    if (window.CrosstalkATGuide) return;
    installStyle();
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
    window.addEventListener('pageshow', schedule);
    schedule();
    window.CrosstalkATGuide = Object.freeze({ version: VERSION,
      status: () => ({ state: active ? 'ready' : 'dormant', id: active?.id || null }) });
  }
  return { VERSION, MODELS, CSS, exactPath, titleMatches, findTarget, buildGuide, mountTarget, start };
});
