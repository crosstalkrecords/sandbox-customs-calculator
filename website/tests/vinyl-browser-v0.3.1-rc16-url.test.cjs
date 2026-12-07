const test = require('node:test');
const assert = require('node:assert/strict');
const b = require('../vinyl-browser-v0.3.1-rc16.js');

const choices = {
  genre: { options: [{ value: 'Jazz' }, { value: 'Rock' }] },
  format: { options: [{ value: 'LP' }, { value: '7"' }] },
  year: { options: [{ value: '1975' }] },
  country: { options: [{ value: 'Japan' }] }
};

test('category URL preserves editor preview state and restores validated choices', () => {
  const base = 'https://www.crosstalkrecords.com/used-vinyl?theme=review&revision=16';
  const state = { sort: 'artist-az', facets: { genre: 'Jazz', format: 'LP',
    year: '1975', country: 'Japan' }, view: 'list', shown: 47 };
  const next = b.browseURL(base, state);
  assert.match(next, /^\/used-vinyl\?theme=review&revision=16&xt_sort=artist-az/);
  assert.deepEqual(b.browseStateFromURL(next, choices), state);
  assert.equal(b.browseURL(next, { sort: 'recent', facets: {}, view: 'grid', shown: 24 }),
    '/used-vinyl?theme=review&revision=16');
});

test('unknown URL values cannot become filter variables or unbounded loads', () => {
  const bad = '/newsealed-vinyl?xt_sort=oops&xt_genre=Unlisted&xt_format=CD&xt_year=9999' +
    '&xt_country=Elsewhere&xt_view=tiles&xt_shown=999999';
  assert.deepEqual(b.browseStateFromURL(bad, choices), {
    sort: 'recent', facets: {}, view: 'grid', shown: 24
  });
  assert.deepEqual(b.browseStateFromURL('/newsealed-vinyl?xt_shown=48', choices).shown, 48);
});
