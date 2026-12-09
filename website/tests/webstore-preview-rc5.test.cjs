const test = require('node:test');
const assert = require('node:assert/strict');
const shop = require('../shop-all-browser-v0.1.4-rc5.js');

test('first-page cards carry real offer prices before the complete scan', () => {
  const item = {id:'1782705256',uri:'https://www.crosstalkrecords.com/product/1782705256/voucher',
    type:'ProductItem',data:{title:'Gift Voucher',images:[]},
    listings:[{prices:{sale:50},stock:{quantity:1},secondHand:false},
      {prices:{sale:25},stock:{quantity:1},secondHand:false}]};
  const rows = shop.previewRows([shop.normalize(item,0)]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].price,25);
  assert.equal(rows[0].count,2);
  assert.equal(rows[0].condition,'New');
  assert.equal(rows[0].preOrder,false);
});

