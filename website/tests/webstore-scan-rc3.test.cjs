const test = require('node:test');
const assert = require('node:assert/strict');
const all = require('../shop-all-browser-v0.1.2-rc3.js');
const vinyl = require('../vinyl-browser-v0.3.2-rc17.js');

function item(id, artist, used=false) {
  return {id:String(id),uri:`https://www.crosstalkrecords.com/release/${id}/record`,
    type:'ReleaseItem',isForbiddenForSale:false,
    data:{title:`Title ${id}`, artists:[{name:artist}],images:[],
      formats:[{name:'Vinyl',descriptions:['LP']}],genres:['Rock']},
    listings:[{secondHand:used,prices:{sale:30},stock:{quantity:1}}]};
}

test('Shop All scans in a bounded parallel window and validates ordered pages', async () => {
  let active=0,peak=0;const progress=[],previews=[];
  const rows=await all.fetchAll(async ({variables})=>{
    active++;peak=Math.max(peak,active);
    const p=variables.pagination.page;
    await new Promise(resolve=>setTimeout(resolve,p%4===0?2:8));
    active--;
    return {data:{inventoryItems:{items:p<=6?[item(p,`Artist ${p}`)]:[],
      pagination:{page:p,hasMore:p<6}}}};
  },undefined,x=>progress.push(x),first=>previews.push(first.map(x=>x.id)));
  assert.equal(peak,4);
  assert.deepEqual(rows.map(x=>x.id),['1','2','3','4','5','6']);
  assert.deepEqual(progress.map(x=>x.page),[1,2,3,4,5,6]);
  assert.deepEqual(previews,[['1']]);
  assert.equal(all.stateFromURL('https://www.crosstalkrecords.com/shop-all',all.options(rows)).sort,'recent');
  assert.equal(all.sorted(all.filterRows(rows,{q:'',condition:'',media:'',genre:'',format:'',year:'',country:'',price:'',letter:''}),'za')[0].id,'6');
});

test('Shop All fails closed on a duplicated page even when requests overlap', async () => {
  await assert.rejects(all.fetchAll(async ({variables})=>({data:{inventoryItems:{
    items:[item(1,'A')],pagination:{page:variables.pagination.page,hasMore:variables.pagination.page<2}
  }}})),/changed during scan/);
});

test('New full-category sort scans in parallel and preserves page order', async () => {
  let active=0,peak=0;const progress=[];
  const rows=await vinyl.collectFullCategory({category:'sealed'},
    {transport:async ({variables})=>{
      active++;peak=Math.max(active,peak);const p=variables.pagination.page;
      await new Promise(resolve=>setTimeout(resolve,p%3===0?2:8));active--;
      return {data:{inventoryItems:{items:p<=5?[item(p,`Artist ${6-p}`)]:[],
        pagination:{page:p,hasMore:p<5}}}};
    },onProgress:x=>progress.push(x)});
  assert.equal(peak,3);
  assert.deepEqual(rows.map(x=>x.id),['1','2','3','4','5']);
  assert.deepEqual(progress.map(x=>x.page),[1,2,3,4,5]);
  assert.deepEqual(vinyl.sortFullRows(rows,'artist-az').map(x=>x.id),['5','4','3','2','1']);
});

test('Used full-category sort fails closed on duplicate inventory', async () => {
  await assert.rejects(vinyl.collectFullCategory({category:'used'},
    {transport:async ({variables})=>({data:{inventoryItems:{
      items:[item(1,'A',true)],pagination:{page:variables.pagination.page,hasMore:variables.pagination.page<2}
    }}})}),/changed during sort/);
});
