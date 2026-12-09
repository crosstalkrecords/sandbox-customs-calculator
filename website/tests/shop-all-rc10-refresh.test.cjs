const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');

const target = process.env.XT_SHOP_MODULE || 'shop-all-browser-v0.1.7-rc10.js';
const moduleDir = process.env.XT_SHOP_MODULE_DIR ||
  (fs.existsSync(path.join(__dirname,target))?__dirname:path.join(__dirname,'..'));
const source = fs.readFileSync(path.join(moduleDir, target), 'utf8');
const seedDeclaration = source.match(/^  const PUBLIC_SEED=.*;$/m)[0];
const oldSource = fs.readFileSync(path.join(moduleDir,'shop-all-browser-v0.1.7-rc9.js'),'utf8');
const fixtureRaw = () => Array.from({length:121}, (_,i) => ({
  id:String(1000+i),uri:`https://www.crosstalkrecords.com/release/${1000+i}/record-${i}`,
  type:'ReleaseItem',isForbiddenForSale:false,
  data:{title:`Record ${i}`,artists:[{name:`Artist ${i}`}],country:'US',
    genres:i%3===0?['Rock']:['Hip Hop'],releaseDate:'2020-01-01',
    formats:[{name:'Vinyl',descriptions:['LP']}],images:[{uri:`https://example.com/${i}.jpg`}]},
  listings:[{id:String(i),secondHand:false,preOrder:false,prices:{sale:20+i},stock:{quantity:1}}]
}));
const added = genre => ({...fixtureRaw()[1],id:'9001',uri:'https://www.crosstalkrecords.com/release/9001/new-record',
  data:{...fixtureRaw()[1].data,title:'Record new',artists:[{name:'New Artist'}],genres:[genre]}});
const tick = () => new Promise(resolve=>setImmediate(resolve));
async function flush() { for(let i=0;i<5;i++) await tick(); }

function harness({kind='seed',queryString='',initial=fixtureRaw(),scrolled=false}={}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="header"></div><main data-xt-all-browser><p data-xt-all-fallback>Browse stock <a href="/catalogue">Open catalogue</a></p></main></body></html>',
    {url:'https://www.crosstalkrecords.com/shop-all'+queryString,runScripts:'outside-only',pretendToBeVisual:true});
  const {window:w}=dom;
  w.module={exports:{}};w.matchMedia=()=>({matches:true});
  w.scrollToCalls=[];
  w.scrollTo=({left=0,top=0})=>{w.scrollX=left;w.scrollY=top;w.scrollToCalls.push({left,top});};
  w.scrollY=scrolled?500:0;w.scrollX=0;
  w.HTMLElement.prototype.getBoundingClientRect=function(){
    if(this.id==='header')return {top:0,bottom:120,height:120};
    if(this.classList.contains('xt-card')){
      const i=[...this.parentElement.children].indexOf(this),top=450+i*120-w.scrollY;
      return {top,bottom:top+100,height:100};
    }
    return {top:0,bottom:0,height:0};
  };
  // Disable only the automatic bootstrap; mount the complete real module with
  // a controlled public-API response and a small, valid inventory fixture.
  const noBootstrap=source.replace("if (typeof document !== 'undefined') {",'if (false) {');
  w.eval(noBootstrap);
  const api=w.module.exports;
  const rows=initial.map((item,i)=>api.normalize(item,i));
  const at=Date.now()-11*60*1000;
  if(kind==='cache')w.localStorage.setItem('xt-shop-all-v3',JSON.stringify({schema:3,at,rows}));
  else {
    w.module={exports:{}};
    w.eval(noBootstrap.replace(seedDeclaration,'  const PUBLIC_SEED='+JSON.stringify({at,rows})+';'));
  }
  const instanceApi=w.module.exports;
  let resolve,reject,result;
  const gate=new Promise((yes,no)=>{resolve=yes;reject=no;});
  const query=async({variables})=>{
    await gate;
    const page=variables.pagination.page,start=(page-1)*100;
    return {data:{inventoryItems:{items:result.slice(start,start+100),pagination:{page,hasMore:start+100<result.length,limit:100}}}};
  };
  const root=w.document.querySelector('[data-xt-all-browser]');
  instanceApi.mount(root,{query,storage:w.localStorage,session:w.sessionStorage});
  return {dom,w,api:instanceApi,root,rows,at,
    $:selector=>root.querySelector(selector),
    finish:async(items=initial)=>{result=items;resolve();await flush();},
    fail:async()=>{reject(new Error('Simulated refresh failure'));await flush();},
    touch:()=>root.querySelector('.xt-ui').dispatchEvent(new w.Event('pointerdown',{bubbles:true})),
    close:()=>dom.window.close()};
}

test('the shipped seed declaration remains byte-identical, including its original timestamp and artwork',()=>{
  assert.equal(seedDeclaration,oldSource.match(/^  const PUBLIC_SEED=.*;$/m)[0]);
  const seed=JSON.parse(seedDeclaration.slice(seedDeclaration.indexOf('=')+1,-1));
  assert.equal(seed.at,1796806170303);assert.equal(seed.rows.length,1441);
  assert.match(seed.rows.find(r=>r.id==='5723306595').image,/img-0gXPU0R8x0.jpg$/);
  assert.match(seed.rows.find(r=>r.id==='2848413019').image,/img-lsC9lyvFVVl.png$/);
});

test('identical results refresh silently without replacing cards or stealing input focus',async()=>{
  const h=harness();try{
    const first=h.$('.xt-card'),input=h.$('.xt-search input');input.focus();h.touch();
    await h.finish();
    assert.equal(h.$('.xt-card'),first);
    assert.equal(h.w.document.activeElement,input);
    assert.equal(h.$('.xt-freshness').textContent,'');
    assert.equal(h.$('.xt-update-notice').hidden,true);
    assert.equal(h.$('.xt-freshness').hidden,true);
    assert.equal(h.$('.xt-freshness').textContent,'');
    assert.equal(h.w.scrollToCalls.length,0);
  }finally{h.close();}
});

test('a new item outside the selected genre is adopted without an irrelevant update prompt',async()=>{
  const h=harness({queryString:'?xt_genre=Hip+Hop'});try{
    const first=h.$('.xt-card');h.touch();await h.finish([added('Rock'),...fixtureRaw()]);
    assert.equal(h.$('.xt-card'),first);assert.equal(h.$('.xt-update-notice').hidden,true);
    assert.equal(h.$('[data-facet="genre"]').value,'Hip Hop');
    h.$('.xt-clear').click();
    assert.equal(h.$('.xt-card').dataset.xtItemId,'9001');
  }finally{h.close();}
});

for(const kind of ['seed','cache'])test(`${kind} refresh defers a relevant change while the customer is browsing`,async()=>{
  const h=harness({kind,queryString:'?xt_genre=Hip+Hop&xt_view=list'});try{
    const first=h.$('.xt-card');h.touch();await h.finish([added('Hip Hop'),...fixtureRaw()]);
    assert.equal(h.$('.xt-card'),first);
    assert.equal(h.$('.xt-update-notice').hidden,false);
    assert.equal(h.$('.xt-update-message').textContent,'New items available');
    assert.equal(h.$('.xt-update').textContent,'View new items');
    assert.equal(h.$('.xt-grid').classList.contains('list'),true);
    assert.equal(h.$('[data-facet="genre"]').value,'Hip Hop');
    assert.equal(h.$('.xt-freshness').hidden,true);
  }finally{h.close();}
});

test('applying updates retains filters, typed search, sort, list view, loaded count and the visible product anchor',async()=>{
  const h=harness({queryString:'?xt_genre=Hip+Hop&xt_view=list&xt_shown=48',scrolled:true});try{
    h.touch();const before=h.$('.xt-card[data-xt-item-id="1002"]').getBoundingClientRect().top;
    await h.finish([added('Hip Hop'),...fixtureRaw()]);
    const input=h.$('.xt-search input');input.value='Record';
    input.dispatchEvent(new h.w.Event('input',{bubbles:true}));
    h.$('.xt-update').click();
    assert.equal(h.$('[data-facet="genre"]').value,'Hip Hop');
    assert.equal(h.$('.xt-search input').value,'Record');
    assert.equal(h.$('select[aria-label="Sort"]').value,'recent');
    assert.equal(h.$('.xt-grid').classList.contains('list'),true);
    assert.equal(h.root.querySelectorAll('.xt-card').length,48);
    assert.equal(h.$('.xt-card[data-xt-item-id="1002"]').getBoundingClientRect().top,before);
    assert.equal(new URL(h.w.location.href).searchParams.get('xt_genre'),'Hip Hop');
    assert.equal(new URL(h.w.location.href).searchParams.get('xt_q'),'Record');
    assert.equal(h.$('.xt-update-notice').hidden,true);
    assert.equal(h.w.document.activeElement,h.$('.xt-grid'));
  }finally{h.close();}
});

test('a pending notice disappears when the customer selects an unaffected category',async()=>{
  const h=harness({queryString:'?xt_genre=Hip+Hop'});try{
    h.touch();await h.finish([added('Hip Hop'),...fixtureRaw()]);
    assert.equal(h.$('.xt-update-notice').hidden,false);
    const genre=h.$('[data-facet="genre"]');genre.value='Rock';
    genre.dispatchEvent(new h.w.Event('change',{bubbles:true}));
    assert.equal(h.$('[data-facet="genre"]').value,'Rock');
    assert.equal(h.$('.xt-update-notice').hidden,true);
    assert.equal(h.$('.xt-freshness').hidden,true);
    h.$('.xt-clear').click();
    assert.equal(h.$('.xt-card').dataset.xtItemId,'9001');
  }finally{h.close();}
});

test('an emptied selected category remains selected instead of silently broadening the results',async()=>{
  const h=harness({queryString:'?xt_genre=Hip+Hop'});try{
    h.touch();await h.finish(fixtureRaw().map(item=>({...item,data:{...item.data,genres:['Rock']}})));
    assert.equal(h.$('.xt-update-message').textContent,'Updates available');
    h.$('.xt-update').click();
    assert.equal(h.$('[data-facet="genre"]').value,'Hip Hop');
    assert.equal(h.$('.xt-empty').hidden,false);
    assert.equal(h.root.querySelectorAll('.xt-card').length,0);
    assert.match(h.$('.xt-chips').textContent,/Genre: Hip Hop/);
    assert.equal(new URL(h.w.location.href).searchParams.get('xt_genre'),'Hip Hop');
  }finally{h.close();}
});

test('a failed refresh keeps saved results and uses a short, honest notice',async()=>{
  const h=harness();try{
    const first=h.$('.xt-card');await h.fail();
    assert.equal(h.$('.xt-card'),first);
    assert.equal(h.$('.xt-freshness').hidden,false);
    assert.equal(h.$('.xt-freshness').textContent,'Showing saved results. Live stock couldn’t be checked.');
    assert.equal(h.$('.xt-update-notice').hidden,true);
    assert.equal(h.root.dataset.xtStockSnapshotAt,String(h.at));
  }finally{h.close();}
});

test('the request deadline remains active while the JSON response body is stalled',async()=>{
  const h=harness();try{
    let timer,cleared=false,bodyStarted=false;
    h.w.setTimeout=(fn,delay)=>{assert.equal(delay,12000);timer=fn;return 7;};
    h.w.clearTimeout=id=>{if(id===7)cleared=true;};
    h.w.fetch=async(_url,{signal})=>({ok:true,json:()=>new Promise((_resolve,reject)=>{
      bodyStarted=true;signal.addEventListener('abort',()=>reject(new Error('Body aborted')),{once:true});
    })});
    const pending=h.api.transport({query:'test',variables:{}});
    await tick();assert.equal(bodyStarted,true);assert.equal(cleared,false);
    timer();await assert.rejects(pending,/Body aborted/);assert.equal(cleared,true);
  }finally{h.close();}
});
