const test = require('node:test');
const assert = require('node:assert/strict');
const vinyl = require('../vinyl-browser-v0.3.4-rc19.js');
const all = require('../shop-all-browser-v0.1.6-rc7.js').PUBLIC_SEED;

test('public category snapshot matches the full stock export and sorts globally', () => {
  const {at,rows} = vinyl.PUBLIC_VINYL_SEED;
  assert.ok(Math.abs(at-all.at) < 60 * 60 * 1000);
  assert.equal(rows.sealed.length,557);
  assert.equal(rows.used.length,862);
  for(const [category,used] of [['sealed',false],['used',true]]) {
    const eligible = all.rows.filter(item => item.media==='Vinyl' &&
      item.offers.some(offer => offer.used===used));
    assert.deepEqual(new Set(rows[category].map(row=>row.id)),
      new Set(eligible.map(row=>row.id)));
    assert.ok(rows[category].every(row => row.path.startsWith('/release/') &&
      row.price >= 0 && Number.isFinite(row.price)));
    assert.ok(rows[category].every(row =>
      Object.keys(row).sort().join(',') ===
      'artist,condition,id,image,offerCount,path,preOrder,price,title'));
    const ordered=vinyl.sortFullRows(rows[category],'artist-az');
    assert.equal(ordered[0].artist,category==='used'?'999':'*NSYNC');
  }
});
