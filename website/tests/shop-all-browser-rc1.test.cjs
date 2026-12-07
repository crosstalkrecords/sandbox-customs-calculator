const assert = require('node:assert/strict');
const test = require('node:test');
const b = require('../shop-all-browser-v0.1.0-rc1.js');

const item = (id, name, title, price, secondHand=false) => ({
  id, uri:`https://www.crosstalkrecords.com/release/${id}/a-record`,
  type:'ReleaseItem', isForbiddenForSale:false,
  data:{title, country:'Australia', releaseDate:'2020-01-01', genres:['Rock'],
    artists:[{name}], formats:[{name:'Vinyl',descriptions:['LP']}], images:[]},
  listings:[{id:`L${id}`,secondHand,preOrder:false,stock:{quantity:1},prices:{sale:price}}]
});

test('complete scan traverses all pages and sorts global artist/price order', async () => {
  const payloads=[
    {items:[item('101','Zebra','First',20),item('102','Alpha','Second',40)],pagination:{page:1,hasMore:true}},
    {items:[item('103','Beta','Third',30,true)],pagination:{page:2,hasMore:false}}
  ];
  const calls=[];
  const rows=await b.fetchAll(async ({variables})=>{
    calls.push(variables);return {data:{inventoryItems:payloads[variables.pagination.page-1]}};
  });
  assert.deepEqual(calls.map(v=>v.pagination.page),[1,2]);
  assert.equal(calls[0].filters.stock,'inStock');
  assert.deepEqual(b.sorted(b.filterRows(rows,{q:'',condition:'',media:'',genre:'',format:'',year:'',country:'',price:'',letter:''}),'az').map(r=>r.artist),['Alpha','Beta','Zebra']);
  assert.deepEqual(b.sorted(b.filterRows(rows,{q:'',condition:'',media:'',genre:'',format:'',year:'',country:'',price:'',letter:''}),'price-low').map(r=>r.price),[20,30,40]);
});

test('condition, facets, search, letter and URL state compose', () => {
  const rows=[b.normalize(item('101','Zebra','First',20),0),b.normalize(item('102','Alpha','Second',40,true),1)];
  const state={q:'alpha',condition:'Used',media:'Vinyl',genre:'Rock',format:'LP',year:'2020',country:'Australia',price:'from25',letter:'A',sort:'price-high',view:'list',shown:48};
  assert.deepEqual(b.filterRows(rows,state).map(r=>r.id),['102']);
  const choices=b.options(rows);
  const url=b.stateURL('https://www.crosstalkrecords.com/shop-all',state);
  assert.deepEqual(b.stateFromURL(url,choices),state);
});

test('incomplete or changing inventory never renders a partial global view', async () => {
  await assert.rejects(()=>b.fetchAll(async()=>({data:{inventoryItems:{items:[],pagination:{page:1,hasMore:true}}}})),/Incomplete/);
  await assert.rejects(()=>b.fetchAll(async({variables})=>({data:{inventoryItems:{items:[item('101','Zebra','First',20)],pagination:{page:variables.pagination.page,hasMore:variables.pagination.page===1}}}})),/changed during scan/);
});

test('unsafe product paths and empty stock are excluded', () => {
  const bad=item('101','Zebra','First',20);bad.uri='https://external.example/release/101/a-record';
  assert.equal(b.normalize(bad,0),null);
  const out=item('102','Alpha','Second',40);out.listings[0].stock.quantity=0;
  assert.equal(b.normalize(out,0),null);
});
