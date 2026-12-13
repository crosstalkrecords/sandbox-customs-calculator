/* Offline shopper navigation tests. Playwright when installed, VM fallback.
 * node new-arrivals-browser.cjs ../vinyl-browser-v0.4.0-rc22.js --dom --gap
 * node new-arrivals-browser.cjs vinyl-browser-v0.3.6-rc21.js --control --dom
 * --gap adds the optional 72-unavailable-in-a-row stress test.
 * Mocked routes only. No actual shop, network, stock mutations or checkout.
 */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const script = fs.readFileSync(path.resolve(__dirname,process.argv[2] || '../vinyl-browser-v0.4.0-rc22.js'),'utf8');
const control=process.argv.includes('--control');
const origin = 'https://www.crosstalkrecords.com';
const endpoint = 'https://stock-snapshot-api-production.up.railway.app/arrivals-v1.json';
const num = n=>String(n).padStart(4,'0');
const names = ['used','sealed'];
const generate = (key, i) => {
 const id=String((key==='used'?7500000000:8500000000)+i);
 const artist='Band '+num((i*13+45)%600);
 return {id,uri:'/release/'+id+'/test-'+i,type:'ReleaseItem',isForbiddenForSale:false,
   data:{title:'Album '+num(i),artists:[{name:artist,id:String(4500000+i)}],formats:[{name:'Vinyl',descriptions:['LP']}],
    images:[{uri:origin+'/images/'+id+'.png'}],genres:[i%2?'Rock':'Jazz'],country:'Australia',releaseDate:'1981-01-01'},
   listings:[{id:'1'+id,preOrder:false,secondHand:key==='used',available:'2025-11-10T08:51:55.000Z',stock:{quantity:1},prices:{sale:610-i}}]};
};
const byCategory=Object.fromEntries(names.map(k=>[k,Array.from({length:600},(_,i)=>generate(k,i))]));
const sample = Object.fromEntries(names.map(k=>[k,byCategory[k].map((r,i,a)=>a[(83+i*7)%600].id)]));
const byID=Object.fromEntries(Object.values(byCategory).flat().map(x=>[x.id,x]));
const html=k=>'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}main{width:100%;max-width:1100px;margin:auto}button,input,select{font:inherit;}[hidden]{display:none!important}</style></head><body><main><div class="column"><div class="block embed"><section data-xt-vinyl-browser data-xt-category="'+k+'"><p data-xt-native-fallback><a href="/catalogue">Browse native</a></p></section></div><div class="block mb-gutter-2x collection" id="native">Original records</div></div></main><script src="/../vinyl-browser-v0.4.0-rc22.js"></script></body></html>';
const expected=(k,mode)=>mode==='offline'||mode==='stale'||mode==='malformed'||mode==='lookupFail'||control?byCategory[k].map(x=>x.id):sample[k];
const sortModes=['price-low','artist-az','artist-za','price-high','title-za','title-az','oldest','recent'];
const orderFor=(k,value,rank)=>{
 if(value==='recent')return rank;
 if(value==='oldest')return [...rank].reverse();
 const text=r=>value.startsWith('artist')?r.data.artists[0].name:r.data.title;
 const sign=value.endsWith('-za')||value==='price-high'?-1:1;
 return [...byCategory[k]].sort((a,b)=>sign*(value.startsWith('price')?
   a.listings[0].prices.sale-b.listings[0].prices.sale : text(a).localeCompare(text(b)))).map(z=>z.id);
};
const cardSelector='[data-xt-grid] .xt-card>a';
const sleepForState=async(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:4000});
const ids=p=>p.locator(cardSelector).evaluateAll(a=>a.map(el=>el.pathname.split('/')[2]));
const shape=p=>p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth,document.querySelector('[data-xt-vinyl-browser]').clientWidth]);
const selected=p=>p.locator('[data-xt-sort]').inputValue();
const ready=async(p,count)=>{
 await sleepForState(p,([sel,count])=>{const s=document.querySelector('[data-xt-status]');return s&&/records shown/i.test(s.textContent)&&document.querySelectorAll(sel).length>=count},[cardSelector,count]);
 return ids(p);
};
const firstPage=async(p,ch)=>{
 const got=await ready(p,24);
 assert.deepEqual(got.slice(0,24),ch.slice(0,24));
 assert.equal(new Set(got).size,got.length);
};
const bin=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQI12P4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==','base64');
async function test(browser,k,width,mode='ok') {
 const context=browser && await browser.newContext({viewport:{width,height:width<700?844:936},serviceWorkers:'block'});
 const p=context&&await context.newPage();if(p)p.setDefaultTimeout(4000);
 const bad=[],calls={feed:0,items:0,inventory:0,facets:0,search:0};
 const url=origin+(k==='used'?'/used-vinyl':'/newsealed-vinyl');
 const unavailable=mode==='gap'?sample[k].slice(24,96):sample[k].slice(0,10);
 if(p)p.on('pageerror',e=>bad.push('pageerror '+e.message));
 const handle=async route=>{
  const r=route.request(),u=new URL(r.url());
  try {
   if(r.url()===endpoint) {
    calls.feed++;
    if(mode==='offline'||mode==='home-offline'||mode==='allFail')return route.fulfill({status:503,headers:{'access-control-allow-origin':origin},body:'Unavailable'});
    return route.fulfill({status:200,headers:{'access-control-allow-origin':origin},json:{schema:1,at:Date.now()-(mode==='stale'?96*3600000:50),...sample,...(mode==='malformed'?{[k]:[sample[k][0],sample[k][0],'javascript:bad()']}: {})}});
   }
   if(u.origin!==origin){bad.push('unexpected destination '+u.origin);return route.abort();}
   if(u.pathname==='/../vinyl-browser-v0.4.0-rc22.js')return route.fulfill({contentType:'application/javascript',body:script});
   if(u.pathname.includes('vinyl'))return route.fulfill({contentType:'text/html',body:html(k)});
   if(u.pathname==='/search'){calls.search++;return route.fulfill({contentType:'text/html',body:'<h1>Shop search</h1>'});}
   if(u.pathname.startsWith('/release/')) return route.fulfill({contentType:'text/html',body:'<h1>Product</h1>'});
   if(u.pathname.startsWith('/images/')||u.pathname==='/favicon.ico')return route.fulfill({contentType:'image/png',body:bin});
   if(u.pathname==='/graphql'&&r.method()==='POST'){
    const {query,variables}=r.postDataJSON();
    if(mode==='allFail')return route.fulfill({status:503,body:'Unavailable'});
    if(query.includes('inventoryFiltersPagination')){
     calls.facets++;
     return route.fulfill({json:{data:{inventoryFiltersPagination:{filters:[{key:'genres',type:'string',options:[{_id:'Jazz',matches:300},{_id:'Rock',matches:300}]}],pages:6}}}});
    }
    const lookup=arr=>arr.map(id=>{
     const row=byID[id];
     if(!row||mode==='gap'&&unavailable.includes(id))return null;
     if(mode!=='missing'&&mode!=='home-missing')return row;
     const item=structuredClone(row);
     switch(unavailable.indexOf(id)){
      case 0:item.listings[0].stock.quantity=0;break;
      case 1:item.isForbiddenForSale=true;break;
      case 2:item.listings[0].secondHand=!item.listings[0].secondHand;break;
      case 3:item.uri='https://example.invalid/other';break;
      case 4:return null;
      case 5:item.listings[0].preOrder=true;break;
      case 6:item.listings[0].available='2099-12-31T23:59:00.000Z';break;
      case 7:item.data.formats=[{name:'CD'}];break;
      case 8:item.listings[0].prices.sale=-100;break;
      case 9:item.listings[0].stock.quantity=-1;break;
     }
     return item;
    }).filter(Boolean);
    if(query.includes('inventoryItems')){
     calls.inventory++;
     const {pagination,filters}=variables;
     assert.equal(filters.condition,k==='used'?'secondhand':'new');
     const a=byCategory[k].filter(x=>!filters.genres?.length||filters.genres.includes(x.data.genres[0]));
     if(pagination.order===1)a.reverse();
     const start=(pagination.page-1)*pagination.limit;
     return route.fulfill({json:{data:{inventoryItems:{items:lookup(a.slice(start,start+pagination.limit).map(t=>t.id)),pagination:{...pagination,hasMore:start+pagination.limit<a.length}}}}});
    }
    if(Array.isArray(variables.ids)){
     calls.items++;
     assert.ok(variables.ids.length <= 30);
     assert.match(query,/items\s*\(\s*ids\s*:\s*\$ids\s*\)/);
     for(const field of ['id','uri','isForbiddenForSale','type','artists','title','images','formats','secondHand','preOrder','available','sale','quantity'])assert.ok(query.includes(field));
     if(mode==='lookupFail'||mode==='home-lookupFail'||(mode==='retry'&&calls.items===2))return route.fulfill({json:{errors:[{message:'Snapshot details unavailable'}]}});
     const details=lookup(variables.ids).reverse();
     if(mode==='missing'||mode==='home-missing'){
      details.push(byCategory[k].at(-1));
      if(details.length>1)details.unshift(details[0]);
     }
     return route.fulfill({json:{data:{items:details}}});
    }
    bad.push('unknown query '+query.slice(0,80));
   }else bad.push('unexpected request '+u.pathname);
   return route.abort();
  }catch(err){bad.push(err.message);return route.abort().catch(()=>{});}
 };
 if (context)await context.route('**/*',handle);
 const tag=[k,width,mode].join('/');
 try{
  if(mode.startsWith('home-')){await runHome({handle,mode:mode.slice(5),calls,unavailable});assert.deepEqual(bad,[]);console.log('PASS simulated DOM',tag,JSON.stringify(calls));return;}
  if (!p){await runDom({url,handle,k,width,mode,calls,unavailable});assert.deepEqual(bad,[]);console.log('PASS simulated DOM',tag,JSON.stringify(calls));return;}
  await p.goto(url);
  if(mode==='allFail'){
   await p.locator('[data-xt-native-fallback]').waitFor({state:'visible'});
   await p.locator('#native').waitFor({state:'visible'});
   assert.equal((await ids(p)).length,0);
  }else{
   const ranking=expected(k,mode).filter(x=>!['missing','gap'].includes(mode)||!unavailable.includes(x));
   await firstPage(p,ranking);
   assert.equal(await p.locator('#native').isVisible(),false);
   if(mode==='ok'||mode==='missing'||mode==='retry'){
    if(!control)assert.ok(calls.feed>0);
    const original=await ids(p), w0=await shape(p);
    assert.equal(w0[0],w0[1],'Grid width');
    await p.locator('[data-xt-view=list]').click();
    assert.equal(await p.locator('[data-xt-view=list]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await shape(p),w0,'List changed width');
    assert.deepEqual(await ids(p),original,'List changed order');
    await p.locator('[data-xt-view=grid]').click();
    await p.locator('[data-xt-more]').click();
    if(mode==='retry'){
     await p.locator('[data-xt-more]',{hasText:'Try again'}).waitFor({state:'visible'});
     assert.deepEqual(await ids(p),original);
     await p.locator('[data-xt-more]').click();
    }
    const loaded=await ready(p,original.length+1);
    assert.equal(new Set(loaded).size,loaded.length,'Duplicate on Load more');
    assert.deepEqual(loaded,ranking.slice(0,loaded.length),'Omission or reordering on Load more');
    assert.equal(new URL(p.url()).searchParams.get('xt_shown'),String(loaded.length));
    if(mode==='ok'){
     await p.locator(cardSelector).nth(25).click();
     await p.waitForURL('**/release/**');
     assert.equal(new URL(p.url()).pathname.split('/')[2],loaded[25]);
     await p.goBack();
     assert.deepEqual(await ready(p,loaded.length),loaded);
     await p.locator('.xt-site-search input').fill('Band 0533 & vinyl');
     await p.locator('.xt-site-search button').click();
     await p.waitForURL('**/search?**');
     assert.equal(new URL(p.url()).searchParams.get('term'),'Band 0533 & vinyl');
     await p.goBack();
     assert.deepEqual(await ready(p,loaded.length),loaded);
     await p.locator('[data-xt-open]').click();
     await p.locator('[data-xt-facet=genre]').selectOption('Rock');
     if(width<850)await p.locator('[data-xt-close]').click();
     const rock=ranking.filter(id=>byID[id].data.genres[0]==='Rock');
     await sleepForState(p,([sel,f])=>document.querySelector(sel)?.pathname.split('/')[2]===f&&document.querySelectorAll(sel).length===24,[cardSelector,rock[0]]);
     await firstPage(p,rock);
     assert.equal(new URL(p.url()).searchParams.get('xt_genre'),'Rock');
     await p.locator('[data-xt-remove=genre]').click();
     await sleepForState(p,([sel,n])=>document.querySelectorAll(sel)[1]?.pathname.split('/')[2]===n,[cardSelector,ranking[1]]);
     await firstPage(p,ranking);
     for(const value of sortModes){
      await p.locator('[data-xt-sort]').selectOption(value);
      if(control && !['recent','oldest'].includes(value) && await p.locator('[data-xt-stock-update]').isVisible())await p.locator('[data-xt-stock-update]').click();
      if(value==='recent'){
       await sleepForState(p,([sel,f])=>document.querySelector(sel)?.pathname.split('/')[2]===f,[cardSelector,ranking[0]]);
       await firstPage(p,ranking);
      }
      else {
       const sorted=orderFor(k,value,ranking);
       await sleepForState(p,([sel,f])=>document.querySelector(sel)?.pathname.split('/')[2]===f,[cardSelector,sorted[0]]);
       assert.deepEqual((await ids(p)).slice(0,24),sorted.slice(0,24));
      }
      assert.equal(await selected(p),value);
     }
    }
   }
  }
  assert.deepEqual(bad,[]);
  console.log('PASS',tag,JSON.stringify(calls));
 }catch(err){
  console.error('FAIL',tag,err.message.slice(0,430),JSON.stringify({calls,bad:bad.slice(0,2),status:p&&await p.locator('[data-xt-status]').textContent({timeout:400}).catch(()=>null),first:p&&(await ids(p)).slice(0,4)}));process.exitCode=1;
 }finally{if(context)await context.close();}
}
(async()=>{
 const executablePath=process.env.CHROMIUM_BIN||'/usr/bin/chromium';
 const canLaunch=!process.argv.includes('--dom')&&require('node:child_process').spawnSync(executablePath,['--version']).status===0;
 const browser=canLaunch&&await require('playwright').chromium.launch({executablePath,headless:true,args:['--disable-background-networking','--disable-component-update','--disable-default-apps','--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  for(const k of names)await Promise.all([390,1363].map(width=>test(browser,k,width)));
  if(!control)for(const mode of ['offline','stale','malformed','lookupFail','missing','retry','allFail'])await test(browser,mode==='missing'?'sealed':'used',390,mode);
  if(process.argv.includes('--gap'))await test(null,'used',390,'gap');
  if(!control)for(const mode of ['ok','missing','lookupFail','offline','replace'])await test(null,'used',390,'home-'+mode);
 }finally{if(browser)await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

// Browser-free fallback: mount the unmodified component, simulate the DOM methods it uses,
// and assert observable state. The fallback does not certify a browser's visual layout.
async function runDom({url,handle,k,width,mode,calls,unavailable}){
 const vm=require('node:vm');
 const element=(attrs={})=>{
   const listeners={},classes=new Set();
   return {listeners,children:[],style:{},textContent:'',hidden:false,innerHTML:'',value:'',
    addEventListener(name,f){(listeners[name] ||= []).push(f);},removeEventListener(){},focus(){},contains(){return false;},
    fire(name,ev={}){for(const f of listeners[name]||[])f({target:this,...ev});},
    setAttribute(n,v){attrs[n]=String(v);},removeAttribute(n){delete attrs[n];},hasAttribute(n){return Object.hasOwn(attrs,n);},getAttribute(n){return attrs[n]??null;},
    classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s)},
    appendChild(node){this.children.push(node);},replaceChildren(...children){this.children=children;this.innerHTML='';},
    insertAdjacentHTML(pos,body){assert.equal(pos,'beforeend');this.innerHTML+=body;this.children.push(body);},
    querySelectorAll(){return [];},querySelector(){return null;}};
 };
 const win={...element(),innerWidth:width,location:new URL(url),matchMedia:()=>({matches:width<=850})};
 const update=(state,title,href)=>{win.location=new URL(href,win.location);};
 win.history={state:null,pushState:update,replaceState:update};
 const fallback=element(),link={href:origin+'/catalogue'},root=element({'data-xt-category':k}),app=element();
 const native=element(),embed={matches:s=>s==='.block.embed',nextElementSibling:native};
 native.matches=s=>s==='.block.mb-gutter-2x.collection';
 root.parentElement=embed; embed.parentElement={matches:s=>s==='.column',children:[embed,native],firstElementChild:embed,lastElementChild:native};
 root.querySelector=s=>s==='[data-xt-native-fallback]'?fallback:null;
 fallback.querySelector=s=>s==='a[href]'?link:null;
 const selectors=new Map(),part=s=>{if(!selectors.has(s))selectors.set(s,element());return selectors.get(s);};
 const ui=key=>part('[data-xt-'+key+']');
 app.querySelector=s=>s==='[data-xt-search]'?null:part(s);
 const doc={...element(),body:element(),head:element(),baseURI:url,getElementById:()=>null,createElement:t=>t==='div'?app:element()};
 async function fakeFetch(source,args={}){
   const req={url:()=>String(source),method:()=>args.method||'GET',postDataJSON:()=>JSON.parse(args.body)};
   let res;
   await handle({request:()=>req,abort(){throw Error('No matching route')},fulfill(opts){res=new Response(opts.json?JSON.stringify(opts.json):opts.body,{status:opts.status||200,headers:opts.headers})}});
   if(args.signal?.aborted)throw Error('aborted');
   return res;
 }
 const env=vm.createContext({module:{exports:{}},URL,URLSearchParams,AbortController,AbortSignal,Response,fetch:fakeFetch,queueMicrotask,setTimeout,clearTimeout,setInterval,clearInterval,console});
 vm.runInContext(script,env);
 env.window=win;env.document=doc;win.fetch=fakeFetch;env.location=win.location;
 const mounting=env.module.exports.mount(root);
 assert.ok(mounting);
 const cards=()=>[...ui('grid').innerHTML.matchAll(/href="\/release\/(\d+)\//g)].map(m=>m[1]);
 const settle=async()=>{for(let n=0;n<3;n++)await new Promise(r=>setImmediate(r));};
 const rank=expected(k,mode).filter(x=>!['missing','gap'].includes(mode)||!unavailable.includes(x));
 function verify(expectedIDs,label){
  const got=cards();assert.ok(got.length>=24,label+' insufficient '+got.length+', '+ui('status').textContent);
  assert.deepEqual(got.slice(0,24),expectedIDs.slice(0,24),label+' order '+got.slice(0,3)+' vs '+expectedIDs.slice(0,3));
  assert.equal(new Set(got).size,got.length,label+' duplicates');
 }
 try {
  await settle();
  if(mode==='allFail'){
   assert.equal(native.hasAttribute('data-xt-vinyl-browser-native-hidden'),false);
   assert.equal(fallback.hidden,false);
   assert.equal(cards().length,0);
   return;
  }
  verify(rank,'initial');
  assert.equal(fallback.hidden,true);assert.equal(native.hasAttribute('data-xt-vinyl-browser-native-hidden'),true);
  assert.match(app.innerHTML,/<form[^>]*action="\/search"[^>]*method="get">[\s\S]*name="term"/);
  if(mode!=='ok'&&mode!=='missing'&&mode!=='retry'&&mode!=='gap')return;
  if(!control)assert.ok(calls.feed);
  ui('view="list"').fire('click');
  assert.equal(win.location.searchParams.get('xt_view'),'list');
  assert.equal(ui('grid').classList.contains('xt-list'),true);
  ui('view="grid"').fire('click');
  assert.equal(ui('grid').classList.contains('xt-list'),false);
  ui('more').fire('click');await settle();
  if(mode==='gap'&&cards().length===24){
   assert.equal(ui('more').hidden,false);
   ui('more').fire('click');await settle();
  }
  if(mode==='retry'){
   assert.equal(ui('more').textContent,'Try again');
   assert.deepEqual(cards(),rank.slice(0,24));
   ui('more').fire('click');await settle();
  }
  assert.ok(cards().length>=48);
  assert.deepEqual(cards(),rank.slice(0,cards().length),'Load more omitted or repeated records');
  assert.equal(win.location.searchParams.get('xt_shown'),String(cards().length));
  if(!control && width===390){
   const firstTwo=win.location.href;
   for(let i=0;i<30&&!ui('more').hidden;i++){
    const prev=cards().length;
    ui('more').fire('click');await settle();
    assert.equal(cards().length,Math.min(rank.length,prev+24));
   }
   assert.equal(ui('more').hidden,true);
   assert.deepEqual(cards(),rank,'full traversal');
   win.location=new URL(firstTwo);win.fire('popstate');await settle();
   assert.deepEqual(cards(),rank.slice(0,48));
  }
  if(mode!=='ok')return;
  const previous=win.location.href,shown=cards();
  ui('open').fire('click');
  if(width<=850){assert.equal(ui('facets').classList.contains('xt-open'),true);ui('close').fire('click');assert.equal(doc.body.style.overflow,undefined);}
  else assert.equal(ui('facets').classList.contains('xt-inline-open'),true);
  ui('facet-fields').fire('change',{target:{getAttribute:()=>'genre',value:'Rock'}});
  await settle();assert.equal(win.location.searchParams.get('xt_genre'),'Rock');
  verify(rank.filter(id=>byID[id].data.genres[0]==='Rock'),'genre filter');
  win.location=new URL(previous); win.fire('popstate'); await settle();
  assert.deepEqual(cards(),shown,'Back did not restore ordering and page length');
  for(const value of sortModes){
   ui('sort').value=value;ui('sort').fire('change');await settle();
   if(!ui('stock-update').hidden){ui('stock-update').fire('click');await settle();}
   verify(orderFor(k,value,rank),value);
  }
  if(!control){
   // Two rapid changes with pending responses must only show the last choice.
   for(const value of ['oldest','artist-az','price-low','recent']){
    ui('sort').value=value;ui('sort').fire('change');
   }
   await settle();verify(rank,'rapid sort');
   assert.equal(win.location.searchParams.has('xt_sort'),false);
   assert.equal(ui('grid').hasAttribute('aria-busy'),false);
  }
 }finally{mounting.detachGestures?.();}
}

async function runHome({handle,mode,calls,unavailable}){
 const vm=require('node:vm');
 const location=new URL(origin+'/');
 const node=()=>({
  attrs:{},children:[],dataset:{},style:{},className:'',isConnected:true,
  setAttribute(n,v){this.attrs[n]=v;},closest(){return null;},querySelector(){return null;},
  append(el){this.children.push(el);},replaceChildren(...arr){this.children=arr;},addEventListener(){},
  get childElementCount(){return this.children.length;}
 });
 const section=pathname=>{
  const list=node();
  list.closest=s=>s==='#article.homepage .block.collection'?{querySelector:()=>new URL(pathname,origin)}:null;
  for(let j=0;j<12;j++){
   const tile=node();tile.className='tile releaseItem';tile.matches=s=>s==='.tile.releaseItem';
   tile.querySelector=s=>s==='a.artwork'?{pathname:'/release/123/other'+j,className:'artwork'}:null;
   list.append(tile);
  }
  list.original=[...list.children];return list;
 };
 const shelves=[section('/used-vinyl'),section('/collection/14/new-arrivals-sealed'),section('/christmas-picks')];
 const document={createElement:node,querySelectorAll:s=>s==='#article.homepage .block.collection .entries'?shelves:[]};
 const window={location};
 let unlock;const pause=new Promise(r=>unlock=r);
 const fetch=async(source,args={})=>{
  if(String(source)===endpoint)await pause;
  const req={url:()=>String(source),method:()=>args.method||'GET',postDataJSON:()=>JSON.parse(args.body)};
  let res;
  await handle({request:()=>req,abort(){throw Error('Unexpected route');},fulfill(opts){res=new Response(opts.json?JSON.stringify(opts.json):opts.body,{status:opts.status||200,headers:opts.headers})}});
  return res;
 };
 const env=vm.createContext({module:{exports:{}},URL,URLSearchParams,AbortController,AbortSignal,Response,fetch,queueMicrotask,setTimeout,clearTimeout,setInterval,clearInterval,console});
 vm.runInContext(script,env);Object.assign(env,{location,document,window});
 const refresh=()=>env.module.exports.refreshHome();
 const settle=async()=>{for(let i=0;i<3;i++)await new Promise(r=>setImmediate(r));};
 refresh();refresh();await settle();
 for(const shelf of shelves)assert.deepEqual(shelf.children,shelf.original,'Native shelf while pending');
 if(mode==='replace')shelves[0].children=[node()];
 unlock(); await settle();
 assert.equal(calls.feed,1);
 for(const [i,k] of names.entries()){
  const shelf=shelves[i];
  if(mode==='replace'&&i===0){assert.equal(shelf.childElementCount,1);continue;}
  if(['lookupFail','offline'].includes(mode)){
   assert.deepEqual(shelf.children,shelf.original);assert.equal(shelf.dataset.xtArrivals,undefined);continue;
  }
  const target=sample[k].filter(id=>mode!=='missing'||!unavailable.includes(id)).slice(0,12);
  assert.equal(shelf.dataset.xtArrivals,k);
  assert.equal(shelf.children.length,12);
  shelf.children.forEach((card,n)=>{
   const row=byID[target[n]], [art,controls,artist,title]=card.children;
   assert.equal(art.href,row.uri);
   assert.equal(art.children[0].src,row.data.images[0].uri);
   assert.equal(title.children[0].href,row.uri);
   assert.equal(title.children[0].textContent,row.data.title);
   assert.equal(artist.children[0].children[0].textContent,row.data.artists[0].name);
   assert.equal(controls.children[0].children[0].textContent,'A$'+row.listings[0].prices.sale.toFixed(2));
  });
 }
 assert.deepEqual(shelves[2].children,shelves[2].original,'Christmas changed');
 const before=calls.items;refresh();await settle();assert.equal(calls.items,before);
 location.pathname='/other';refresh();
 for(const [i,shelf] of shelves.entries()){
  if(mode==='replace'&&i===0){assert.equal(shelf.childElementCount,1);continue;}
  assert.deepEqual(shelf.children,shelf.original,'Original native collection not restored');
 }
}
