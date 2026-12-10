// Paste as JavaScript (without <script> tags) into Common Ground's JavaScript editor.
// It does nothing on the live Customs page. Remove it after staging is retired.
(() => {
  if (location.pathname !== '/staging-ground-customs-calculator-december') return;
  const origin = 'https://crosstalkrecords.github.io';
  const id = 'crosstalk-customs-staging';
  let bound = null;

  function request() {
    const frame = document.getElementById(id);
    frame?.contentWindow?.postMessage({
      type: 'crosstalk-customs-layout-request-v1'
    }, origin);
  }

  function bind() {
    const frame = document.getElementById(id);
    if (!frame || frame === bound) return;
    bound = frame;
    frame.addEventListener('load', request);
    // The old candidate can remain cached inside an iframe after GitHub Pages
    // publishes the new file. Give this staging iframe a stable fresh URL.
    const url = new URL(frame.src);
    if (url.origin === origin && url.pathname.endsWith('/calculator-production.html') && url.searchParams.get('embed') !== '20261201-v2') {
      url.searchParams.set('embed', '20261201-v2');
      frame.src = url.toString();
    }
    request();
  }
  window.addEventListener('message', event => {
    const frame = document.getElementById(id);
    if (!frame || event.origin !== origin || event.source !== frame.contentWindow || event.data?.type !== 'crosstalk-customs-layout-v1') return;
    const height = Number(event.data.height);
    if (!Number.isFinite(height) || height < 250 || height > 100000) return;
    const pixels = Math.ceil(height) + 'px';
    frame.style.height = pixels;
    // Common Ground wraps the HTML block in its own fixed-height scroll box.
    // Expand that box as well to leave only the main page scrollbar.
    const wrapper = frame.parentElement;
    if (wrapper) {
      wrapper.style.height = pixels;
      wrapper.style.overflow = 'visible';
    }
    if (event.data.scroll === true) {
      const top = window.scrollY + frame.getBoundingClientRect().top - 155;
      // A smooth scroll can still be moving when someone immediately clicks Back
      // or Continue again. Align each step at once so the next click cannot
      // interrupt an earlier animation and leave the heading off-screen.
      window.scrollTo({
        top: Math.max(0, top),
        behavior: 'instant'
      });
    }
  });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', bind, {
    once: true
  });
  else bind();
  new MutationObserver(bind).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();

(() => {
  if (location.pathname !== '/crosstalk-customs') return;
  const origin = 'https://crosstalkrecords.github.io';
  const prefix = origin + '/crosstalk-customs-calculator/calculator-production.html';
  let bound = null;

  function candidate() {
    return document.querySelector('iframe[src^="' + prefix + '"]');
  }

  function request() {
    bound?.contentWindow?.postMessage({
      type: 'crosstalk-customs-layout-request-v1'
    }, origin);
  }

  function bind() {
    const frame = candidate();
    if (!frame || frame === bound) return;
    bound = frame;
    frame.setAttribute('scrolling', 'no');
    frame.addEventListener('load', request);
    const url = new URL(frame.src);
    if (url.searchParams.get('embed') !== '20261201-v2') {
      url.searchParams.set('embed', '20261201-v2');
      frame.src = url.toString();
    }
    request();
  }

  window.addEventListener('message', event => {
    const frame = candidate();
    if (!frame || event.origin !== origin ||
      event.source !== frame.contentWindow ||
      event.data?.type !== 'crosstalk-customs-layout-v1') return;
    const height = Number(event.data.height);
    if (!Number.isFinite(height) || height < 250 || height > 100000) return;
    const pixels = Math.ceil(height) + 'px';
    frame.style.height = pixels;
    const wrapper = frame.parentElement;
    if (wrapper) {
      wrapper.style.height = pixels;
      wrapper.style.overflow = 'visible';
    }
    if (event.data.scroll === true) {
      const top = window.scrollY + frame.getBoundingClientRect().top - 155;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: 'instant'
      });
    }
  });

  if (document.readyState === 'loading')
    addEventListener('DOMContentLoaded', bind, {
      once: true
    });
  else bind();
  new MutationObserver(bind).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();


/* Crosstalk sitewide ticker v1 */
(() => {
  const message = "FREE WORLDWIDE SHIPPING OVER A$150 | Est. Leichhardt 2022 | WE BUY RECORDS | WE CUT SMALL-RUN VINYL | WE SELL RECORDS | WE SALT DRIVEWAYS | REFURBISHED AND NEW TURNTABLES";

  function mountTicker() {
    const content = document.querySelector('#content');
    if (!content || document.querySelector('#xt-store-ticker')) return;
    const bar = document.createElement('div');
    bar.id = 'xt-store-ticker';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Crosstalk store information');
    const accessible = document.createElement('span');
    accessible.className = 'xt-ticker-sr';
    accessible.textContent = message;
    const track = document.createElement('div');
    track.className = 'xt-ticker-track';
    track.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 2; i++) {
      const copy = document.createElement('span');
      copy.className = 'xt-ticker-copy';
      copy.textContent = message;
      track.appendChild(copy);
    }
    bar.append(accessible, track);
    content.before(bar);
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', mountTicker, {
      once: true
    });
  else mountTicker();
  new MutationObserver(mountTicker).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();

// Crosstalk vinyl browser rc6 — immutable source; route handling lives in the browser.
(() => {
  if (window.__xtVinylBrowserLoaderV17) return;
  window.__xtVinylBrowserLoaderV17 = true;
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@9311c6e70b35582e8a4dd608e07a4ae83c8f36f9/website/vinyl-browser-v0.3.6-rc21.js';
  script.integrity = 'sha384-UocYRBtL1IeqBBDAFwZ+P9re4xKqJRHbGgiEOg5M2HRyUgoQv27B6UfyoN0g0fOi';
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  document.head.appendChild(script);
})();
// Basket CTA appearance v2 — enabled native checkout link only; open-shadow styling.
(() => {
  if (window.__xtBasketCtaStyleV2) return;
  window.__xtBasketCtaStyleV2 = true;
  const hostTag = 'cg-eshop-basket-shell';
  const styleId = 'xt-basket-cta-style-v2';
  const active = '[data-testid="basket-order-summary"] a[data-testid="bos-checkout-button"][href*="/checkout/"]:not([aria-disabled="true"]):not([disabled]):not(.disabled)';
  const css = active + '{background-color:#27213d!important;color:#fff!important;border-color:#27213d!important;transition:none!important}' +
    active + ':hover,' + active + ':focus-visible{background-color:#51436f!important;color:#fff!important}' +
    active + ':focus-visible{outline:3px solid #754baf;outline-offset:2px}';
  let timer = null,
    remaining = 0;

  function inspect() {
    timer = null;
    let waitingForRoot = false;
    document.querySelectorAll(hostTag).forEach(host => {
      const root = host.shadowRoot;
      if (!root) {
        waitingForRoot = true;
        return;
      }
      if (root.getElementById(styleId)) return;
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = css;
      root.appendChild(style);
    });
    if (waitingForRoot && remaining > 0) {
      remaining--;
      timer = setTimeout(inspect, 250);
    }
  }

  function kick() {
    remaining = 40;
    if (timer === null) inspect();
  }

  function start() {
    kick();
    document.addEventListener('click', event => {
      const control = event.composedPath().find(node => node?.matches?.('button,a,[role="button"]'));
      if (!control) return;
      const label = [control.getAttribute('aria-label'), control.getAttribute('title'), control.textContent?.trim().slice(0, 80)].filter(Boolean).join(' ');
      if (/basket|cart|checkout/i.test(label)) kick();
    }, true);
    new MutationObserver(records => {
      if (records.some(record => [...record.addedNodes].some(node => node.nodeType === 1 &&
          (node.matches?.(hostTag) || node.querySelector?.(hostTag))))) kick();
    }).observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {
    once: true
  });
  else start();
})();
// Homepage Collection presentation guard, separately versioned and reversible.
(() => {
  if (window.__xtHomepageArtLoaderV1) return;
  window.__xtHomepageArtLoaderV1 = true;
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@3d44371c4357705bbfa800b1fd80e6eb2a120ecb/website/homepage-art-v0.1.1-rc2.js';
  script.integrity = 'sha384-mCjuDHl7YSANSyx1QcUJrTh4KGJ/di5RxH8tdHLHDCUF6+g3WAWzCiqRriYG4bkw';
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  document.head.appendChild(script);
})();
// Essential Vinyl Titles shelf: route-guarded, stock-checked homepage candidate.
(() => {
  if (window.__xtEssentialsLoaderV3) return;
  window.__xtEssentialsLoaderV3 = true;
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@f57264b5ed0d534737d388d798c990f89f0c62ef/website/essential-vinyl-v0.2.5-rc16.js';
  script.integrity = 'sha384-36Ce8z84jjGQrsQu70gSvCuMSn++p55t2al/JmmB1a1HZuBpCUJhiHrdliYz4IaN';
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  document.head.appendChild(script);
})();

// Inactive theme review: unified browsing, native search and product presentation.
(() => {
  if (window.__xtUnifiedReviewV1) return;
  window.__xtUnifiedReviewV1 = true;
  const assets = [
    ['https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@872479d976b140735129686f4ad5e5c26db56358/website/unified-browse-v0.1.0-rc1.css', 'sha256-6R5NqNO/Lp5E5acPQGdz/n5eBrSnaUtlVsJQyZGwQcc='],
    ['https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@f97f5145dc7f68ab3a573d89af6c06f2f261ec2e/website/home-christmas-trim-v0.1.0-rc2.css', 'sha256-CSblcfU+2XHWl1wM2wznY1JTp/CUiZ+E5He4lD6h0MA='],
    ['https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@07841bbe7980315c52c295ae570bef000c892a5e/website/native-product-presentation-v0.1.0-rc1.css', 'sha384-Ovmsy1PDhGc08ynTlY3cPZoAtzz57qjpsKcemK+IJD+ZNpir/Akho1in9/H7ISTd']
  ];
  for (const [href, integrity] of assets) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.integrity = integrity;
    link.crossOrigin = 'anonymous';
    link.referrerPolicy = 'no-referrer';
    document.head.append(link);
  }
})();

/* Crosstalk navigation: keep Japanese in Shop Vinyl and surface the gift and turntable guides. */
(() => {
  const additions = [
    ['/audio-technica-turntables', 'Turntables'],
    ['/gift-cards', 'Gift Cards'],
    ['/merch', 'Merch']
  ];
  let queued = false;

  function apply() {
    queued = false;
    document.querySelectorAll('nav.menu.header .content').forEach(content => {
      const dropdown = Array.from(content.children).find(el => el.classList.contains('dropdown') && el.querySelector('.navItem')?.textContent.trim().toLowerCase() === 'shop vinyl');
      const list = dropdown?.querySelector('.subMenu ul');
      content.querySelectorAll('a[href="/essential-vinyl"]').forEach(seasonalLink => {
        if (seasonalLink.textContent.trim() !== 'Christmas Picks') seasonalLink.textContent = 'Christmas Picks';
      });
      const japanese = Array.from(content.children).find(el => el.matches('a[href="/japanese-pressings"],a[href="/collection/22/japanese-pressings"]'));
      if (japanese && list) {
        japanese.setAttribute('href', '/collection/22/japanese-pressings');
        if (!list.querySelector('a[href="/collection/22/japanese-pressings"]')) {
          const item = document.createElement('li');
          item.className = 'entry';
          item.appendChild(japanese);
          list.appendChild(item);
        } else japanese.remove();
      }
      if (list && !list.querySelector('a[href="/shop-all"]')) {
        const item = document.createElement('li');
        item.className = 'entry';
        const link = document.createElement('a');
        link.className = 'link xt-nav-added';
        link.href = '/shop-all';
        link.textContent = 'Shop all stock';
        item.appendChild(link);
        list.insertBefore(item, list.firstChild);
      }
      additions.forEach(([href, label]) => {
        if (Array.from(content.children).some(el => el.matches('a[href="' + href + '"]'))) return;
        const link = document.createElement('a');
        link.className = 'link xt-nav-added';
        link.href = href;
        link.textContent = label;
        const contact = Array.from(content.children).find(el => el.matches('a[href="/contact-us"]'));
        content.insertBefore(link, contact || null);
      });
      content.classList.add('xt-nav-ready');
    });
    const shell = document.querySelector('.header-shell-mobile');
    if (shell && !shell.querySelector('.xt-mobile-links')) {
      const nav = document.createElement('nav');
      nav.className = 'xt-mobile-links';
      nav.setAttribute('aria-label', 'Shop shortcuts');
      [
        ['/shop-all', 'Shop Vinyl'],
        ['/gift-cards', 'Gift Cards'],
        ['/audio-technica-turntables', 'Turntables']
      ].forEach(([href, label]) => {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = label;
        nav.append(a);
      });
      shell.append(nav);
    }
  }

  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(apply);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, {
    once: true
  });
  else apply();
  new MutationObserver(mutations => {
    if (mutations.some(m => [...m.addedNodes].some(node =>
        node.nodeType === 1 && (node.matches?.('.header-shell-mobile,nav.menu.header') ||
          node.querySelector?.('.header-shell-mobile,nav.menu.header'))))) schedule();
  }).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();

/* Crosstalk gift card: personal preview and a single native-backed amount control. */
(() => {
  const productPath = '/product/1782705256/crosstalk-records-crosstalk-records-gift-voucher';
  const values = [...new Set([25, ...Array.from({
    length: 50
  }, (_, i) => (i + 1) * 10)])].sort((a, b) => a - b);
  let queued = false;

  function preview() {
    const root = document.getElementById('xt-gifts');
    if (!root || root.dataset.xtReady) return;
    const fields = {
      to: root.querySelector('#xt-to-input'),
      from: root.querySelector('#xt-from-input'),
      message: root.querySelector('#xt-message-input'),
      amount: root.querySelector('#xt-amount-input'),
      code: root.querySelector('#xt-code-input')
    };
    const outputs = {
      to: root.querySelector('#xt-gift-to'),
      from: root.querySelector('#xt-gift-from'),
      message: root.querySelector('#xt-gift-message'),
      amount: root.querySelector('#xt-gift-amount'),
      code: root.querySelector('#xt-gift-code-preview')
    };
    if (Object.values(fields).some(x => !x) || Object.values(outputs).some(x => !x)) return;
    const form = root.querySelector('#xt-gift-form');
    const help = document.createElement('p');
    help.id = 'xt-gift-editor-help';
    help.className = 'xt-gift-editor-help';
    help.textContent = 'Edit or clear the recipient and sender text.';
    form.prepend(help);
    [
      [fields.to, 'Recipient text'],
      [fields.from, 'Sender text']
    ].forEach(([field, copy]) => {
      const label = field.closest('label');
      const text = label && [...label.childNodes].find(node => node.nodeType === 3);
      if (text) text.textContent = copy;
      const describedBy = field.getAttribute('aria-describedby');
      field.setAttribute('aria-describedby', [describedBy, help.id].filter(Boolean).join(' '));
    });
    root.dataset.xtReady = '1';
    const alignButtons = [...root.querySelectorAll('[data-message-align]')];

    function setMessageAlign(value) {
      if (!['left', 'center', 'right'].includes(value)) return;
      outputs.to.style.textAlign = value;
      outputs.from.style.textAlign = value;
      outputs.message.style.textAlign = value;
      alignButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.messageAlign === value)));
    }
    alignButtons.forEach(button => button.addEventListener('click', () => setMessageAlign(button.dataset.messageAlign)));
    setMessageAlign('center');
    const write = (node, value, fallback) => {
      node.textContent = value || fallback;
      node.classList.toggle('empty', !value)
    };

    function update() {
      write(outputs.to, fields.to.value.trim(), '');
      write(outputs.from, fields.from.value.trim(), '');
      write(outputs.message, fields.message.value.trim(), 'Your message goes here.');
      write(outputs.code, fields.code.value.trim(), 'Code after purchase');
      root.querySelector('.preview').classList.toggle('has-code', !!fields.code.value.trim());
      const amount = Number(fields.amount.value);
      outputs.amount.textContent = 'A$' + amount;
      const buy = root.querySelector('a[href^="/product/1782705256/"]');
      if (!buy) return;
      buy.target = '_blank';
      buy.rel = 'noopener';
      buy.textContent = 'Buy A$' + amount + ' gift card';
      buy.href = productPath + '#gift-' + amount;
    }
    const reverse = root.querySelector('.reverse');
    fields.message.addEventListener('focus', () => {
      if (reverse) reverse.open = true
    });
    fields.message.addEventListener('input', () => {
      if (reverse) reverse.open = true
    });
    [fields.to, fields.from, fields.amount].forEach(field => field.addEventListener('focus', () => {
      if (reverse) reverse.open = false
    }));
    let printWasOpen = false;
    window.addEventListener('beforeprint', () => {
      if (reverse) {
        printWasOpen = reverse.open;
        reverse.open = true
      }
    });
    window.addEventListener('afterprint', () => {
      if (reverse) reverse.open = printWasOpen
    });
    root.querySelector('#xt-gift-form').addEventListener('submit', e => e.preventDefault());
    root.querySelector('#xt-gift-print').addEventListener('click', () => window.print());
    Object.values(fields).forEach(field => {
      field.addEventListener('input', update);
      field.addEventListener('change', update)
    });
    update();
  }

  function purchase() {
    if (!location.pathname.startsWith('/product/1782705256/')) return;
    document.querySelectorAll('.buttons').forEach(native => {
      const originals = [...native.querySelectorAll('[data-testid="item-add-to-basket-button"]')];
      if (originals.length < 40 || native.previousElementSibling?.classList.contains('xt-voucher-picker')) return;
      const byAmount = new Map();
      originals.forEach(button => {
        const match = button.querySelector('.prices .price')?.textContent.trim().match(/^A\$(\d+)(?:\.00)?$/);
        if (match) byAmount.set(Number(match[1]), button);
      });
      if (byAmount.size < 40) return;
      const picker = document.createElement('div');
      picker.className = 'xt-voucher-picker';
      const label = document.createElement('label');
      label.textContent = 'Amount';
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Gift card amount');
      [...byAmount.keys()].sort((a, b) => a - b).forEach(value => {
        const option = document.createElement('option');
        option.value = String(value);
        option.textContent = 'A$' + value;
        select.append(option)
      });
      const wanted = Number(location.hash.match(/^#gift-(\d+)$/)?.[1] || 50);
      select.value = byAmount.has(wanted) ? String(wanted) : String(byAmount.has(50) ? 50 : [...byAmount.keys()][0]);
      label.append(select);
      const button = document.createElement('button');
      button.type = 'button';
      const update = () => {
        button.textContent = 'Add A$' + select.value + ' gift card to basket'
      };
      select.addEventListener('change', update);
      button.addEventListener('click', () => {
        const target = byAmount.get(Number(select.value));
        if (target?.classList.contains('available')) target.click()
      });
      update();
      const note = document.createElement('p');
      note.textContent = 'The unique voucher code is emailed after purchase.';
      picker.append(label, button, note);
      native.before(picker);
      native.classList.add('xt-voucher-native-hidden');
    });
  }

  function tilePrice() {
    document.querySelectorAll('a[href^="/product/1782705256/"]').forEach(link => {
      const price = link.closest('[data-testid="item-tile"]')?.querySelector('.priceAndActions .price span.price');
      if (price && price.textContent !== 'A$10–A$500') price.textContent = 'A$10–A$500';
    });
  }

  function apply() {
    queued = false;
    preview();
    purchase();
    tilePrice()
  }

  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(apply)
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, {
    once: true
  });
  else apply();
  new MutationObserver(records => {
    if (records.some(r => [...r.addedNodes].some(n => n.nodeType === 1))) schedule()
  }).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  window.addEventListener('hashchange', schedule);
})();
// Japanese collection browser rc1 — isolated to the real collection route.
(() => {
  if (window.__xtJapaneseCollectionLoaderV1) return;
  window.__xtJapaneseCollectionLoaderV1 = true;
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@39142bfc98e96d5828426d7da734771d5cea3a60/website/japanese-collection-browser-v0.1.1-rc2.js';
  script.integrity = 'sha384-+K7rkTYFyyfJUUCc57iHreMOjJEZ0xY3Wd4LK7VcaP2Sy4NM1QVczjU8KPOUscXq';
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  document.head.appendChild(script);
})();
/* Shop All: mount the tested complete-stock browser on its article only. */
(() => {
  if (window.__xtShopAllLoaderV1) return;
  window.__xtShopAllLoaderV1 = true;
  let loaded = false;

  function load() {
    if (loaded || location.pathname.replace(/\/$/, '') !== '/shop-all' ||
      !document.querySelector('[data-xt-all-browser]')) return;
    loaded = true;
    observer.disconnect();
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@d996bd3dbf46169cb8020d47ffdc5754bc9d3f80/website/shop-all-browser-v0.1.7-rc10.js';
    script.integrity = 'sha384-Hk8qu9jO2tlBTFKTOB81YXB/FbqjQW13GuO950ERLUQ2fNx1QnaNjHhYW0XTdyWG';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    document.head.appendChild(script);
  }
  const observer = new MutationObserver(load);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load, {
    once: true
  });
  else load();
})();

/* White-line homepage sleigh; mounted only in the homepage hero. */
(() => {
  if (window.__xtSleighLoaderV1) return;
  window.__xtSleighLoaderV1 = true;
  let loaded = false;

  function load() {
    if (loaded || location.pathname.replace(/\/$/, '') !== '' || !document.querySelector('#article.homepage .xt-hero')) return;
    loaded = true;
    observer.disconnect();
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@09ed34d14b349a1f58f1fafb5aff3e95fc6dd66e/website/homepage-sleigh-v0.1.3.js';
    script.integrity = 'sha384-iI9NFnAbXEpIifAbU+l7TKcfjYenwK7R6Q+D3Iw05rKTqlQFIu3kkT8MQRxhkRWC';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    document.head.appendChild(script);
  }
  const observer = new MutationObserver(load);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load, {
    once: true
  });
  else load();
})();

/* Route only the homepage arrivals headings to their matching browsable pages. */
(() => {
  if (window.__xtHomeArrivalsLinksV1) return;
  window.__xtHomeArrivalsLinksV1 = true;
  const destinations = new Map([
    ['/collection/14/new-arrivals-sealed', '/newsealed-vinyl'],
    ['/collection/2/new-arrivals-used', '/used-vinyl']
  ]);

  function repair() {
    if (location.pathname.replace(/\/+$/, '') !== '' || !document.querySelector('#article.homepage')) return;
    document.querySelectorAll('#article.homepage .block.collection .header a.title[href], #article.homepage .block.collection .header a.seeMore[href]').forEach(link => {
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      const target = destinations.get(url.pathname);
      if (target && link.getAttribute('href') !== target) link.setAttribute('href', target);
    });
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (location.pathname.replace(/\/+$/, '') !== '') return;
    const link = event.target.closest?.('#article.homepage .block.collection .header a.title[href], #article.homepage .block.collection .header a.seeMore[href]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    const target = destinations.get(url.pathname) || ([...destinations.values()].includes(url.pathname) ? url.pathname : null);
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const destination = new URL(target, location.origin);
    if (new URLSearchParams(location.search).has('theme')) destination.search = location.search;
    location.assign(destination.href);
  }, true);
  new MutationObserver(repair).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', repair, {
    once: true
  });
  else repair();
  window.addEventListener('pageshow', repair);
  window.addEventListener('popstate', repair);
})();
/* RC13 hats, hero ratio and native collection navigation repair. */