const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { isMissingCoverURL, planSection, labelForCollectionHref } =
  require('../homepage-art-v0.1.1-rc2.js');

const generic = 'https://static.common-ground.io/shops/141/media/MissingItem_1080x1080-IqQ6mhW3E.jpg';
const real = 'https://creators-images-production.fra1.cdn.digitaloceanspaces.com/releases/7235793170/img-c-9554517962.jpeg';
global.window = { location: { href: 'https://www.crosstalkrecords.com/', origin: 'https://www.crosstalkrecords.com' } };

function tile(id, src, currentSrc = src, href = `/release/${id}/record`, srcset = null, complete = true) {
  const image = { currentSrc, complete,
    getAttribute: name => name === 'src' ? src : name === 'srcset' ? srcset : null,
    closest: () => null };
  const link = { getAttribute: name => name === 'href' ? href : null,
    querySelector: selector => selector === 'img' ? image : null };
  return { id, querySelector: selector => selector === 'a.artwork[href]' ? link : null };
}

assert.equal(isMissingCoverURL(generic), true);
assert.equal(isMissingCoverURL(`${generic}?width=600`), true);
for (const value of [real, 'http://static.common-ground.io/shops/141/media/MissingItem_1.jpg',
  'https://evil.example/shops/141/media/MissingItem_1.jpg',
  'https://static.common-ground.io/shops/999/media/MissingItem_1.jpg',
  'https://static.common-ground.io/shops/141/media/real-record.jpg', '', 'not a URL']) {
  assert.equal(isMissingCoverURL(value), false, value);
}

const sealed = Array.from({ length: 12 }, (_, n) => tile(n + 100, n === 3 ? generic : real));
const used = Array.from({ length: 12 }, (_, n) => tile(n + 200, [0, 3, 4].includes(n) ? generic : real));
assert.deepEqual(planSection(sealed).map(t => t.id), [103]);
assert.deepEqual(planSection(used).map(t => t.id), [200, 203, 204]);
assert.deepEqual(planSection(Array.from({ length: 12 }, (_, n) => tile(n + 300, real))), []);
assert.deepEqual(planSection([tile(1, generic), tile(2, real), tile(3, real)]), []);
const realTail = Array.from({ length: 11 }, (_, n) => tile(n + 400, real));
assert.deepEqual(planSection([tile(1, generic, real), ...realTail]).map(t => t.id), [1],
  'fixed src remains authoritative before lazy image selection settles');
assert.deepEqual(planSection([tile(1, generic, real, '/release/1/record', 'real 600w'), ...realTail]), [],
  'responsive real currentSrc stays visible');
assert.deepEqual(planSection([tile(1, generic, generic, '/release/1/record', 'generic 600w', false), ...realTail]), [],
  'incomplete responsive source stays visible');
assert.deepEqual(planSection([tile(1, generic, generic, '/release/1/record', 'generic 600w'), ...realTail]).map(t => t.id), [1],
  'completed responsive generic currentSrc is omitted');
assert.deepEqual(planSection([tile(1, generic, generic, 'https://other.example/release/1'), ...realTail]), []);
assert.equal(sealed[3].querySelector('a.artwork[href]').getAttribute('href'), '/release/103/record');

assert.equal(labelForCollectionHref('/collection/14/new-arrivals-sealed?sort=available'), 'Sealed arrivals');
assert.equal(labelForCollectionHref('/collection/2/new-arrivals-used'), 'Used arrivals');
assert.equal(labelForCollectionHref('/collection/20/2026-releases'), null);
assert.equal(labelForCollectionHref('https://other.example/collection/14/new-arrivals-sealed'), null);

async function checkRerenderAndRouteExit() {
  const source = fs.readFileSync(require.resolve('./crosstalk-homepage-art-rc2-candidate.js'), 'utf8');
  let callback, loadListener, headingText = 'New Arrivals - Sealed', writes = 0;
  const anchor = {
    getAttribute: key => key === 'href' ? '/collection/14/new-arrivals-sealed?sort=available' : null,
    querySelector: key => key === 'h2' ? heading : null
  };
  const heading = {
    get textContent() { return headingText; },
    set textContent(value) { headingText = value; writes += 1; callback?.(); },
    closest: key => key === 'a.title[href]' ? anchor : null
  };
  const domTiles = [tile(10, generic, '', '/release/10/record', 'generic 600w', false),
    ...Array.from({ length: 4 }, (_, n) => tile(n + 11, real))];
  for (const card of domTiles) {
    const classes = new Set();
    card.classList = { add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name) };
  }
  const section = {
    querySelector: key => key === '.header a.title[href]' ? anchor :
      key === '.header h2' ? heading : null,
    querySelectorAll: () => domTiles
  };
  const document = {
    documentElement: {}, head: { appendChild() {} },
    getElementById: () => null,
    createElement: () => ({ id: '', textContent: '' }),
    addEventListener: (name, fn, capture) => {
      if (name === 'load') { assert.equal(capture, true); loadListener = fn; }
    },
    querySelector: key => key === '#article.homepage' ? {} : null,
    querySelectorAll: key => key === '#article.homepage .block.collection' ? [section] : []
  };
  const window = { location: {
    href: 'https://www.crosstalkrecords.com/', pathname: '/', origin: 'https://www.crosstalkrecords.com'
  }, addEventListener() {} };
  class MockObserver {
    constructor(fn) { callback = fn; }
    observe(_target, config) {
      assert.equal(config.childList, true);
      assert.equal(config.characterData, true);
      assert.deepEqual(Array.from(config.attributeFilter), ['src', 'srcset']);
    }
  }
  vm.runInNewContext(source, { document, window, MutationObserver: MockObserver,
    queueMicrotask, URL });
  const settle = async () => { await Promise.resolve(); await Promise.resolve(); };
  await settle();
  assert.equal(headingText, 'Sealed arrivals');
  assert.equal(writes, 1, 'initial visible copy changed once');
  assert.equal(anchor.getAttribute('href'), '/collection/14/new-arrivals-sealed?sort=available');

  // Model React replacing the heading text node during an in-place rerender.
  heading.textContent = 'New Arrivals - Sealed';
  await settle();
  assert.equal(headingText, 'Sealed arrivals');
  assert.equal(writes, 3, 'one React write and one correcting write, then stable');

  const lazyImage = domTiles[0].querySelector('a.artwork[href]').querySelector('img');
  lazyImage.complete = true;
  lazyImage.currentSrc = generic;
  loadListener({ target: { tagName: 'IMG', closest: () => section } });
  await settle();
  assert.equal(domTiles[0].classList.contains('xt-home-missing-cover-hidden'), true,
    'lazy responsive generic is omitted after image load');

  window.location.pathname = '/about';
  window.location.href = 'https://www.crosstalkrecords.com/about';
  callback();
  await settle();
  assert.equal(headingText, 'New Arrivals - Sealed', 'source heading restored when leaving home');
  assert.equal(writes, 4, 'restoration settles without observer loop');
  assert.equal(domTiles[0].classList.contains('xt-home-missing-cover-hidden'), false,
    'homepage card class clears when leaving home');
}

checkRerenderAndRouteExit().then(() =>
  console.log('Homepage cover and display label checks passed')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
