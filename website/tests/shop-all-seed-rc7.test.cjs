const test = require('node:test');
const assert = require('node:assert/strict');
const shop = require('../shop-all-browser-v0.1.6-rc7.js');

test('published stock seed is complete, sanitised and supports global sorts', () => {
  const rows = shop.PUBLIC_SEED.rows;
  assert.equal(rows.length, 1441);
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
  assert.equal(rows.reduce((n, row) => n + row.offers.length, 0), 1506);
  assert.ok(shop.validRows(rows));
  assert.deepEqual(Object.keys(rows[0]).sort(), [
    'artist','country','formats','genres','id','image','media','offers',
    'path','position','sortName','title','year'
  ]);
  assert.ok(rows.every(row => /^\/(release|product|book)\/\d+\//.test(row.path)));
  assert.ok(rows.every(row => row.offers.every(offer => Number.isFinite(offer.price))));
  assert.equal(shop.sorted(shop.filterRows(rows, {
    q:'',media:'',condition:'Used',genre:'',format:'',year:'',country:'',price:'',letter:''
  }), 'az').length, 869);
  assert.equal(shop.sorted(shop.filterRows(rows, {
    q:'',media:'',condition:'',genre:'',format:'',year:'',country:'',price:'',letter:''
  }), 'az')[0].artist, '*NSYNC');
  assert.ok(!/listing_private_comments|listing_cost|listing_supplier|listing_location|listing_created_by/
    .test(JSON.stringify(rows)));
});
