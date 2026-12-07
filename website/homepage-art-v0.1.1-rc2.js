/* Crosstalk Records — homepage native Collection presentation guard.
 * Candidate for an inactive theme only. It does not change inventory, product
 * links, collection names or any Common Ground collection configuration.
 */
(() => {
  'use strict';

  const VERSION = '0.1.1-rc2';
  const HIDDEN = 'xt-home-missing-cover-hidden';
  const STYLE_ID = 'xt-home-missing-cover-style';
  const SECTION_SELECTOR = '#article.homepage .block.collection';
  const TILE_SELECTOR = '.entries > [data-testid="item-tile"].releaseItem';
  const DISPLAY_LABELS = Object.freeze({
    '/collection/14/new-arrivals-sealed': 'Sealed arrivals',
    '/collection/2/new-arrivals-used': 'Used arrivals'
  });
  const MIN_REMAINING = 4;
  const managed = new Set();
  const managedLabels = new Map();
  let scheduled = false;

  function isMissingCoverURL(value) {
    if (!value) return false;
    try {
      const url = new URL(value, 'https://www.crosstalkrecords.com');
      return url.protocol === 'https:' && url.hostname === 'static.common-ground.io' &&
        /^\/shops\/141\/media\/MissingItem_[^/]+\.(?:jpe?g|png|webp)$/i.test(url.pathname);
    } catch { return false; }
  }

  function isHomepage() {
    return window.location.pathname.replace(/\/+$/, '') === '' &&
      Boolean(document.querySelector('#article.homepage'));
  }

  function isReleaseLink(value) {
    if (!value) return false;
    try {
      const url = new URL(value, window.location.href);
      return url.origin === window.location.origin && /^\/release\/\d+(?:\/|$)/i.test(url.pathname);
    } catch { return false; }
  }

  function labelForCollectionHref(value) {
    if (!value) return null;
    try {
      const base = typeof window === 'undefined' ? 'https://www.crosstalkrecords.com/' : window.location.href;
      const url = new URL(value, base);
      if (url.protocol !== 'https:' || url.origin !== new URL(base).origin ||
          url.username || url.password) return null;
      return DISPLAY_LABELS[url.pathname.replace(/\/+$/, '')] || null;
    } catch { return null; }
  }

  function imageOf(tile) {
    const link = tile.querySelector('a.artwork[href]');
    return isReleaseLink(link?.getAttribute('href')) ? link.querySelector('img') : null;
  }

  function shouldOmit(tile) {
    const image = imageOf(tile);
    if (!image) return false;
    const src = image.getAttribute('src');
    const responsive = Boolean(image.getAttribute('srcset') ||
      image.closest('picture')?.querySelector('source[srcset]'));
    // This shop's native tiles have one fixed src and no srcset: that exact
    // Common Ground URI is authoritative even before a lazy image loads.
    // With responsive sources, only trust the selected completed currentSrc;
    // leave an ambiguous card visible until the browser makes its selection.
    return responsive ? Boolean(image.complete && isMissingCoverURL(image.currentSrc)) :
      isMissingCoverURL(src || image.currentSrc);
  }

  function planSection(tiles) {
    const missing = tiles.filter(shouldOmit);
    // If the collection becomes sparse or malformed, leave its native cards
    // alone rather than turning an entire homepage section into an empty row.
    return tiles.length - missing.length >= MIN_REMAINING ? missing : [];
  }

  function sections() {
    if (!isHomepage()) return [];
    return [...document.querySelectorAll(SECTION_SELECTOR)].map(section => ({
      section,
      tiles: [...section.querySelectorAll(TILE_SELECTOR)].slice(0, 100)
    }));
  }

  function headingFor(section) {
    const anchor = section.querySelector('.header a.title[href]');
    const heading = anchor?.querySelector('h2');
    const href = anchor?.getAttribute('href');
    const label = labelForCollectionHref(href);
    return heading && label ? { heading, href, label } : null;
  }

  function syncHeading(section, nextLabels) {
    const entry = headingFor(section);
    if (!entry) return;
    const { heading, href, label } = entry;
    if (!managedLabels.has(heading)) {
      managedLabels.set(heading, { original: heading.textContent, href, label });
    }
    nextLabels.add(heading);
    // A React rerender can restore the source collection name. Change only
    // when the visible text differs; our observer then settles in one pass.
    if (heading.textContent !== label) heading.textContent = label;
  }

  function restoreStaleHeadings(nextLabels) {
    for (const [heading, previous] of managedLabels) {
      if (nextLabels.has(heading)) continue;
      const anchor = heading.closest('a.title[href]');
      if (anchor?.getAttribute('href') === previous.href &&
          heading.textContent === previous.label) heading.textContent = previous.original;
      managedLabels.delete(heading);
    }
  }

  function status() {
    return sections().map(({ section, tiles }) => ({
      title: section.querySelector('.header h2')?.textContent?.trim() || '',
      cards: tiles.length,
      generic: tiles.filter(shouldOmit).length,
      hidden: tiles.filter(tile => tile.classList.contains(HIDDEN)).length
    }));
  }

  function apply() {
    scheduled = false;
    const next = new Set();
    const nextLabels = new Set();
    for (const { section, tiles } of sections()) {
      syncHeading(section, nextLabels);
      for (const tile of planSection(tiles)) next.add(tile);
    }
    restoreStaleHeadings(nextLabels);
    for (const tile of managed) if (!next.has(tile)) tile.classList.remove(HIDDEN);
    for (const tile of next) if (!managed.has(tile)) tile.classList.add(HIDDEN);
    managed.clear();
    for (const tile of next) managed.add(tile);
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(apply);
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { isMissingCoverURL, planSection, labelForCollectionHref, VERSION };
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `#article.homepage .block.collection .entries > .${HIDDEN}{display:none!important}`;
  if (!document.getElementById(STYLE_ID)) (document.head || document.documentElement).appendChild(style);
  window.CrosstalkHomepageArt = Object.freeze({ version: VERSION, status });
  new MutationObserver(schedule).observe(document.documentElement, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['src', 'srcset']
  });
  document.addEventListener('load', event => {
    if (event.target?.tagName === 'IMG' && event.target.closest?.(SECTION_SELECTOR)) schedule();
  }, true);
  window.addEventListener('popstate', schedule);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('resize', schedule);
  schedule();
})();
