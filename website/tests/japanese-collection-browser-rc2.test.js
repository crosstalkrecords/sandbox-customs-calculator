const assert = require('node:assert/strict');
const browser = require('../japanese-collection-browser-v0.1.1-rc2.js');

const options = {
  genre: ['Jazz', 'Rock'], format: ['LP', '7"'],
  year: ['1978', '1980'], country: ['Japan']
};

const base = 'https://www.crosstalkrecords.com/collection/22/japanese-pressings?sort=posted&order=-1';
const state = {
  sort: 'artist-az', facets: { genre: 'Jazz', format: 'LP', country: 'Japan' },
  view: 'list', shown: 48
};
const path = browser.browseURL(base, state);
assert.ok(path.startsWith('/collection/22/japanese-pressings?sort=posted&order=-1&'));
assert.deepEqual(browser.browseStateFromURL(path, options), state);

const invalid = browser.browseStateFromURL(base +
  '&xt_sort=bogus&xt_genre=Unlisted&xt_view=table&xt_shown=999999', options);
assert.deepEqual(invalid, { sort: 'recent', facets: {}, view: 'grid', shown: 24 });
assert.deepEqual(browser.browseStateFromURL(base + '&xt_shown=25', options).shown, 48);
assert.equal(browser.browseURL(base + '&xt_sort=artist-az&xt_genre=Jazz',
  { sort: 'recent', facets: {}, view: 'grid', shown: 24 }),
  '/collection/22/japanese-pressings?sort=posted&order=-1');

console.log('Japanese collection browser URL state: all checks passed');
