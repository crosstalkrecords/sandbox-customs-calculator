/* Crosstalk Records — homepage native Collection presentation guard.
 * Candidate for an inactive theme only. It changes only the two homepage
 * row links for New/Sealed and Used; native hrefs return on route exit.
 */
(() => {
  'use strict';

  const VERSION = '0.1.2-rc3-route';
  const HIDDEN = 'xt-home-missing-cover-hidden';
  const STYLE_ID = 'xt-home-missing-cover-style';
  const SECTION_SELECTOR = '#article.homepage .block.collection';
  const TILE_SELECTOR = '.entries > [data-testid="item-tile"].releaseItem';
  const HOME_ROUTES = Object.freeze({
    '/collection/14/new-arrivals-sealed': Object.freeze({
      label: 'New / sealed vinyl', nativeLabel: 'New Arrivals - Sealed',
      target: '/newsealed-vinyl' }),
    '/collection/2/new-arrivals-used': Object.freeze({
      label: 'Used vinyl', nativeLabel: 'New Arrivals - Used', target: '/used-vinyl' })
  });
  const MIN_REMAINING = 4;
  const managed = new Set();
  const managedLabels = new Map();
  const managedLinks = new Map();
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
      return HOME_ROUTES[url.pathname.replace(/\/+$/, '')]?.label || null;
    } catch { return null; }
  }

  function routeForCollectionHref(value) {
    if (!value) return null;
    try {
      const url = new URL(value, window.location.href);
      if (url.protocol !== 'https:' || url.origin !== window.location.origin ||
          url.username || url.password || url.hash || [...url.searchParams].length !== 2 ||
          url.searchParams.get('sort') !== 'available' ||
          url.searchParams.get('order') !== '-1') return null;
      return HOME_ROUTES[url.pathname.replace(/\/+$/, '')] || null;
    } catch { return null; }
  }

  function nativeHrefOf(anchor) {
    const current = anchor?.getAttribute('href');
    const previous = managedLinks.get(anchor);
    if (!previous) return current;
    if (current !== previous.nativeHref && current !== previous.target) {
      // React repurposed this anchor. Do not force an old route onto new data.
      managedLinks.delete(anchor);
      return current;
    }
    return previous.nativeHref;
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
    const href = nativeHrefOf(anchor);
    const route = routeForCollectionHref(href);
    return heading && route ? { heading, href, route } : null;
  }

  function syncHeadingAndLinks(section, nextLabels, nextLinks) {
    const entry = headingFor(section);
    if (!entry) return;
    const { heading, href, route } = entry;
    const label = route.label;
    const previous = managedLabels.get(heading);
    if (!previous || previous.href !== href) {
      // React may reuse an h2 for another row before replacing its text.
      const original = previous && heading.textContent === previous.label ?
        route.nativeLabel : heading.textContent;
      managedLabels.set(heading, { original, href, label });
    }
    nextLabels.add(heading);
    // A React rerender can restore the source collection name. Change only
    // when the visible text differs; our observer then settles in one pass.
    if (heading.textContent !== label) heading.textContent = label;
    // Both native links must identify the same exact curated collection. If
    // Common Ground changes a row's destination, leave the new href alone.
    for (const anchor of section.querySelectorAll('.header a.title[href], .header a.seeMore[href]')) {
      if (nativeHrefOf(anchor) !== href) continue;
      if (!managedLinks.has(anchor)) managedLinks.set(anchor, { nativeHref: href, target: route.target });
      nextLinks.add(anchor);
      if (anchor.getAttribute('href') !== route.target) anchor.setAttribute('href', route.target);
    }
  }

  function restoreStaleHeadings(nextLabels) {
    for (const [heading, previous] of managedLabels) {
      if (nextLabels.has(heading)) continue;
      const anchor = heading.closest('a.title[href]');
      if ((anchor?.getAttribute('href') === previous.href ||
           anchor?.getAttribute('href') === routeForCollectionHref(previous.href)?.target) &&
          heading.textContent === previous.label) heading.textContent = previous.original;
      managedLabels.delete(heading);
    }
  }

  function restoreStaleLinks(nextLinks) {
    for (const [anchor, previous] of managedLinks) {
      if (nextLinks.has(anchor)) continue;
      if (anchor.isConnected && anchor.getAttribute('href') === previous.target)
        anchor.setAttribute('href', previous.nativeHref);
      managedLinks.delete(anchor);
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
    const nextLinks = new Set();
    for (const { section, tiles } of sections()) {
      syncHeadingAndLinks(section, nextLabels, nextLinks);
      for (const tile of planSection(tiles)) next.add(tile);
    }
    restoreStaleHeadings(nextLabels);
    restoreStaleLinks(nextLinks);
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
    module.exports = { isMissingCoverURL, planSection, labelForCollectionHref,
      routeForCollectionHref, VERSION };
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `#article.homepage .block.collection .entries > .${HIDDEN}{display:none!important}`;
  if (!document.getElementById(STYLE_ID)) (document.head || document.documentElement).appendChild(style);
  window.CrosstalkHomepageArt = Object.freeze({ version: VERSION, status });
  new MutationObserver(schedule).observe(document.documentElement, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['src', 'srcset', 'href']
  });
  document.addEventListener('load', event => {
    if (event.target?.tagName === 'IMG' && event.target.closest?.(SECTION_SELECTOR)) schedule();
  }, true);
  window.addEventListener('popstate', schedule);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('resize', schedule);
  schedule();
})();
