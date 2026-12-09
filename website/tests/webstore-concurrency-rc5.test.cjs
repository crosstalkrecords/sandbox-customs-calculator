const test = require('node:test');
const assert = require('node:assert/strict');
const shop = require('../shop-all-browser-v0.1.4-rc5.js');

function item(id) {
  return {id:String(id), uri:`https://www.crosstalkrecords.com/release/${id}/record`,
    type:'ReleaseItem', data:{title:`Title ${id}`, artists:[{name:`Artist ${id}`}],
      images:[], formats:[{name:'Vinyl',descriptions:['LP']}], genres:['Rock']},
    listings:[{secondHand:false,prices:{sale:30},stock:{quantity:1}}]};
}

test('full stock scan uses at most eight concurrent requests, returns ordered complete pages', async () => {
  let active=0, peak=0; const pages=[]; const preview=[];
  const rows=await shop.fetchAll(async ({variables})=>{
    active++; peak=Math.max(peak,active);
    const p=variables.pagination.page;
    await new Promise(resolve=>setTimeout(resolve,p%3===0?1:6));
    active--;
    return {data:{inventoryItems:{items:p<=15?[item(p)]:[],pagination:{page:p,hasMore:p<15}}}};
  },undefined,x=>pages.push(x.page),first=>preview.push(first.map(r=>r.id)));
  assert.equal(peak,8);
  assert.deepEqual(rows.map(r=>r.id),Array.from({length:15},(_,i)=>String(i+1)));
  assert.deepEqual(pages,Array.from({length:15},(_,i)=>i+1));
  assert.deepEqual(preview,[['1']]);
});

test('overlapping duplicate pages fail closed', async () => {
  await assert.rejects(shop.fetchAll(async ({variables})=>({data:{inventoryItems:{
    items:[item(1)],pagination:{page:variables.pagination.page,hasMore:variables.pagination.page<2}
  }}})),/changed during scan/);
});
