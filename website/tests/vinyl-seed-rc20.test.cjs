const test = require('node:test');
const assert = require('node:assert/strict');
const vinyl = require('../vinyl-browser-v0.3.5-rc20.js');
const all = require('../shop-all-browser-v0.1.6-rc7.js').PUBLIC_SEED.rows;

test('filtered category seed uses public export facets and preserves prices', () => {
  for (const [category, used] of [['sealed', false], ['used', true]]) {
    const rows = vinyl.PUBLIC_VINYL_SEED.rows[category];
    for (const [key, value] of [['genre','Rock'], ['format','LP'],
      ['country','Australia'], ['year','2026']]) {
      const facets = { [key]: value };
      const seeded = rows.filter(row => vinyl.matchesSeedFacets(row, facets));
      const publicItems = all.filter(row => row.media==='Vinyl' &&
        row.offers.some(offer=>offer.used===used) &&
        (key==='genre' ? row.genres.includes(value) :
         key==='format' ? row.formats.includes(value) : row[key]===value));
      assert.deepEqual(new Set(seeded.map(row=>row.id)),
        new Set(publicItems.map(row=>row.id)));
      assert.ok(seeded.every(row => Number.isFinite(row.price) && row.price>=0));
    }
    assert.ok(rows.every(row => Object.keys(row).sort().join(',') ===
      'artist,condition,country,formats,genres,id,image,offerCount,path,preOrder,price,title,year'));
  }
});
