const test=require('node:test');
const assert=require('node:assert/strict');
const shop=require('../shop-all-browser-v0.1.5-rc6.js');

const item=id=>({id:String(id),uri:`https://www.crosstalkrecords.com/release/${id}/record`,type:'ReleaseItem',
  data:{title:`Title ${id}`,artists:[{name:`Artist ${id}`}],formats:[{name:'Vinyl',descriptions:['LP']}],genres:['Rock']},
  listings:[{prices:{sale:30},stock:{quantity:1},secondHand:false}]});
const rows=Array.from({length:120},(_,i)=>shop.normalize(item(i+1),i));
const storage=value=>({getItem:key=>value[key]||null});
const NOW=Date.now();
test('full local cache survives script versions and preserves global A–Z',()=>{
  const cached=shop.readCache(storage({'xt-shop-all-v2':JSON.stringify({schema:2,at:NOW-3600000,rows})}),null,NOW);
  assert.equal(cached.rows.length,120);
  assert.equal(shop.sorted(cached.rows.map(r=>({...r,price:30})), 'az').length,120);
});
test('legacy same-tab snapshot migrates, but stale or invalid data is refused',()=>{
  const legacy=storage({'xt-shop-all-v1':JSON.stringify({version:'0.1.4-rc5',at:NOW-120000,rows})});
  assert.equal(shop.readCache(storage({}),legacy,NOW).rows.length,120);
  assert.equal(shop.readCache(storage({'xt-shop-all-v2':JSON.stringify({schema:2,at:NOW-86400001,rows})}),null,NOW),null);
  const poisoned=rows.slice();poisoned[0]={...poisoned[0],path:'https://example.com/release/1'};
  assert.equal(shop.readCache(storage({'xt-shop-all-v2':JSON.stringify({schema:2,at:NOW,rows:poisoned})}),null,NOW),null);
});
