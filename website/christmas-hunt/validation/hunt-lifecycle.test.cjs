'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {JSDOM} = require('jsdom');
const hunt = require('../christmas-prize-hunt-v0.1.0-draft.js');

const wait = (ms=30) => new Promise(resolve=>setTimeout(resolve,ms));
const deferred = () => {let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const stateRow=(id,state='available',mode='live',extra={})=>({id,state,redemptionVerified:true,redemptionSource:mode==='demo'?'demo':'common-ground',...extra});
const stateReply=(mode='live',rows=hunt.PRIZES.map(p=>stateRow(p.id,'available',mode)))=>({schema:1,mode,checkedAt:new Date().toISOString(),prizes:rows});
function reply(id,mode='live',extra={}) {
  const prize=hunt.PRIZES.find(p=>p.id===id);
  return {schema:1,mode,prizeId:id,state:'available',redemptionVerified:true,redemptionSource:mode==='demo'?'demo':'common-ground',amount:prize.amount,currency:'AUD',code:'TESTONLY_'+id.replaceAll('-','_').toUpperCase(),terms:'Fixture terms supplied by the test adapter.',...(mode==='preview'?{testVoucherAmount:.01}:{}),...extra};
}
function fixture(t,{path='/',mode='live',enabled=true,adapter:given,html,config={}}={}) {
  const dom=new JSDOM(html||`<!doctype html><html><head></head><body style="overflow: auto; position: relative"><header><a id="ordinary" href="/about">About</a></header><main id="content">${hunt.PRIZES.map(p=>`<div data-xt-hunt-slot="${p.id}"></div>`).join('')}</main></body></html>`,{url:'https://www.crosstalkrecords.com'+path,pretendToBeVisual:true});
  const win=dom.window,calls={state:[],reveal:[],clipboard:[],intervals:new Set(),observers:0};
  win.matchMedia=()=>({matches:true});
  const interval=win.setInterval.bind(win),clear=win.clearInterval.bind(win);
  win.setInterval=(...args)=>{const id=interval(...args);calls.intervals.add(id);return id;};
  win.clearInterval=id=>{calls.intervals.delete(id);return clear(id);};
  const Observer=win.MutationObserver;
  win.MutationObserver=class extends Observer {constructor(fn){super(fn);calls.observers++;}};
  Object.defineProperty(win.navigator,'clipboard',{value:{writeText:async value=>calls.clipboard.push(value)}});
  const adapter=given||{getState:async args=>{calls.state.push(args);return stateReply(mode);},reveal:async args=>{calls.reveal.push(args);return reply(args.prizeId,mode);}};
  const controller=hunt.install(win,{enabled,mode,adapter,...config});
  t.after(()=>{controller.destroy();win.close();});
  const widget=id=>win.document.querySelector(`[data-xt-hunt-owned=widget][data-prize-id="${id}"]`);
  const root=()=>win.document.querySelector('[data-xt-hunt-owned=dialog]')?.shadowRoot;
  const dialog=()=>root()?.querySelector('dialog');
  const action=name=>root()?.querySelector(`[data-action="${name}"]`);
  const open=id=>widget(id).shadowRoot.querySelector('button').click();
  return {win,doc:win.document,controller,calls,widget,root,dialog,action,open,adapter};
}

test('public metadata is sixteen prizes totaling A$123, without code or clue maps',()=>{
  assert.equal(hunt.PRIZES.length,16);
  assert.equal(hunt.PRIZES.reduce((sum,p)=>sum+p.amount,0),123);
  assert.equal(new Set(hunt.PRIZES.map(p=>p.id)).size,16);
  assert.deepEqual(hunt.PRIZES.filter(p=>p.id.startsWith('main-')).map(p=>[p.id,p.amount]),[['main-used',5],['main-home',10],['main-about',10],['main-turntables',25],['main-customs',3]]);
  assert.ok(hunt.PRIZES.every(p=>!('code'in p)&&!('clue'in p)));
  assert.equal(hunt.PRIZES.filter(p=>p.kind==='gift').length,10);
});

test('OFF starts inert; enable, OFF and re-enable clean every owned resource',async t=>{
  const f=fixture(t,{enabled:false});
  assert.equal(f.doc.querySelectorAll('[data-xt-hunt-owned]').length,0);
  assert.equal(f.calls.observers,0);assert.equal(f.calls.intervals.size,0);assert.equal(f.calls.state.length,0);
  f.controller.setEnabled(true);await wait();
  assert.equal(f.controller.status().widgets.length,3);assert.equal(f.calls.intervals.size,2);
  f.open('main-home');f.controller.setEnabled(false);
  assert.equal(f.doc.querySelectorAll('[data-xt-hunt-owned]').length,0);assert.equal(f.calls.intervals.size,0);
  assert.equal(f.doc.body.style.overflow,'auto');assert.equal(f.doc.body.style.position,'relative');
  const before=f.calls.state.length;f.win.dispatchEvent(new f.win.Event('focus'));await wait();assert.equal(f.calls.state.length,before);
  f.controller.setEnabled(true);await wait();assert.equal(f.controller.status().widgets.length,3);
  assert.equal(f.doc.querySelectorAll('[data-xt-hunt-owned=widget]').length,3);
});

test('repeat install and rescan do not duplicate listeners, mounts or reveal calls',async t=>{
  const f=fixture(t);await wait();
  assert.equal(hunt.install(f.win,{enabled:true}),f.controller);
  for(let i=0;i<12;i++)f.controller.rescan();await wait();
  assert.equal(f.doc.querySelectorAll('[data-xt-hunt-owned=widget]').length,3);
  f.open('main-home');assert.equal(f.calls.reveal.length,0);
  f.action('solve').click();f.action('solve')?.click();await wait();
  assert.equal(f.calls.reveal.length,1);assert.equal(f.calls.reveal[0].interaction,'pull-record');
});

test('exact route sets include every gift and avoid catalogue product/cart/checkout',async t=>{
  const f=fixture(t);await wait();
  for(const path of [...new Set(hunt.PRIZES.map(p=>p.route).filter(Boolean))]){
    f.win.history.pushState({},'',path);f.win.dispatchEvent(new f.win.PopStateEvent('popstate'));await wait();
    const expected=hunt.PRIZES.filter(p=>p.route===path||p.id==='footer-runout').map(p=>p.id).sort();
    assert.deepEqual(f.controller.status().widgets.sort(),expected,path);
  }
  for(const path of ['/checkout','/cart','/product/123','/shop-all']){
    f.win.history.pushState({},'',path);f.win.dispatchEvent(new f.win.PopStateEvent('popstate'));await wait();
    assert.equal(f.controller.status().widgets.length,0,path);
  }
});

test('URL-only SPA change cleans old objects, while delayed new slots remount once',async t=>{
  const f=fixture(t);await wait();f.open('main-home');
  f.win.history.pushState({},'','/about');
  await wait(310);
  assert.equal(f.dialog(),null);assert.equal(f.widget('main-home'),null);assert.ok(f.widget('main-about'));
  const old=f.doc.querySelector('[data-xt-hunt-slot="main-about"]');
  old.remove();await wait();assert.equal(f.widget('main-about'),null);
  const slot=f.doc.createElement('div');slot.dataset.xtHuntSlot='main-about';f.doc.querySelector('main').append(slot);await wait();
  assert.equal(f.doc.querySelectorAll('[data-prize-id="main-about"]').length,1);
  f.win.history.replaceState({},'','/');f.win.dispatchEvent(new f.win.PopStateEvent('popstate'));await wait();
  assert.ok(f.widget('main-home'));assert.equal(f.widget('main-about'),null);
});

test('late reveal cannot paint code after SPA navigation, close, OFF or destroy',async t=>{
  for(const exit of ['route','close','off','destroy']){
    const pending=deferred();let signal;
    const f=fixture(t,{adapter:{getState:async()=>stateReply(),reveal:args=>{signal=args.signal;return pending.promise;}}});await wait();
    f.open('gift-home');await wait();
    if(exit==='route'){f.win.history.pushState({},'','/about');f.win.dispatchEvent(new f.win.PopStateEvent('popstate'));}
    else if(exit==='close')f.action('close').click();
    else if(exit==='off')f.controller.setEnabled(false);
    else f.controller.destroy();
    assert.equal(signal.aborted,true,exit);
    pending.resolve(reply('gift-home'));await wait();
    assert.equal(f.root()?.querySelector('.coupon')||null,null,exit);
  }
});

test('late state response is ignored after teardown and cannot mark the next visit',async t=>{
  const pending=deferred();let firstSignal,calls=0;
  const f=fixture(t,{adapter:{getState:args=>{calls++;if(calls===1){firstSignal=args.signal;return pending.promise;}return Promise.resolve(stateReply('live',[]));},reveal:async args=>reply(args.prizeId)}});
  f.win.history.pushState({},'','/about');f.win.dispatchEvent(new f.win.PopStateEvent('popstate'));await wait();
  assert.equal(firstSignal.aborted,true);
  pending.resolve(stateReply('live',[stateRow('main-about','redeemed')]));await wait();
  assert.equal(f.widget('main-about').shadowRoot.querySelector('.status').textContent,'');
});

test('missing, ambiguous or interactive selectors fail quiet; adjacent placements preserve target',async t=>{
  const f=fixture(t,{html:'<main><h2 id="anchor">Native heading</h2><a id="link" href="/about">Existing link</a><p class="ambiguous">A</p><p class="ambiguous">B</p></main>',config:{mounts:{'main-home':{selector:'#anchor',position:'after'},'gift-home':{selector:'#link',position:'append'},'footer-runout':'.ambiguous'}}});await wait();
  assert.deepEqual(f.controller.status().widgets,['main-home']);
  assert.equal(f.doc.querySelector('#anchor').outerHTML,'<h2 id="anchor">Native heading</h2>');
  assert.equal(f.doc.querySelector('#anchor').nextElementSibling,f.widget('main-home'));
  assert.equal(f.doc.querySelector('#link').textContent,'Existing link');
  f.controller.setEnabled(false);assert.equal(f.doc.querySelector('#anchor').nextElementSibling.id,'link');
});

test('reveal and copy never label Claimed; later CG spending does',async t=>{
  const f=fixture(t);await wait();f.open('gift-home');await wait();
  assert.ok(f.root().querySelector('.coupon'));assert.equal(f.widget('gift-home').shadowRoot.querySelector('.status').textContent,'');
  f.action('copy').click();await wait();assert.equal(f.calls.clipboard.length,1);
  assert.equal(f.widget('gift-home').shadowRoot.querySelector('.status').textContent,'');
  f.adapter.getState=async()=>stateReply('live',[stateRow('gift-home','redeemed')]);await f.controller.refresh();
  assert.equal(f.widget('gift-home').shadowRoot.querySelector('.status').textContent,'Claimed');
  assert.equal(f.root().querySelector('.coupon'),null);
  f.adapter.getState=async()=>stateReply();await f.controller.refresh();
  assert.equal(f.widget('gift-home').shadowRoot.querySelector('.status').textContent,'Claimed');
});

test('unverified claims, wrong provenance, duplicate IDs and mode mismatches fail closed',()=>{
  for(const extra of [{redemptionVerified:false},{redemptionSource:'demo'}]){
    assert.equal(hunt.stateOf(stateReply('live',[stateRow('gift-home','redeemed','live',extra)]),'live').get('gift-home').state,'unknown');
  }
  assert.throws(()=>hunt.stateOf(stateReply('demo'),'live'));
  assert.throws(()=>hunt.stateOf(stateReply('live',[stateRow('gift-home'),stateRow('gift-home')]),'live'));
  assert.throws(()=>hunt.stateOf(stateReply('live',[stateRow('unknown-prize')]),'live'));
  assert.throws(()=>hunt.revealOf(reply('main-home','live',{amount:100}),'main-home','live'));
  assert.throws(()=>hunt.revealOf(reply('main-home','live',{code:'<script>'}),'main-home','live'));
  assert.throws(()=>hunt.revealOf(reply('main-home','live',{testVoucherAmount:.01}),'main-home','live'));
  assert.throws(()=>hunt.revealOf(reply('main-home','preview',{terms:''}),'main-home','preview'));
  assert.throws(()=>hunt.revealOf(reply('main-home','live',{id:'gift-home'}),'main-home','live'));
  assert.throws(()=>hunt.revealOf(reply('main-customs','live',{clue:{index:1,word:'WRONG'}}),'main-customs','live'));
});

test('newer disabled/expired/unknown status beats an older reveal, but can later reactivate',async t=>{
  for(const state of ['disabled','expired','unknown']){
    const pending=deferred();let reported='available';
    const f=fixture(t,{adapter:{getState:async()=>stateReply('live',[stateRow('gift-home',reported)]),reveal:()=>pending.promise}});await wait();
    f.open('gift-home');reported=state;await f.controller.refresh();
    pending.resolve(reply('gift-home'));await wait();
    assert.equal(f.widget('gift-home').shadowRoot.querySelector('button').dataset.state,state);
    assert.equal(f.root().querySelector('.coupon'),null);assert.equal(f.action('copy'),null);
    reported='available';await f.controller.refresh();
    assert.equal(f.widget('gift-home').shadowRoot.querySelector('button').dataset.state,'available');
  }
});

test('newer available status cannot manufacture a code from an older unavailable reveal',async t=>{
  for(const older of ['unknown','disabled','expired']){
    const pending=deferred();
    const f=fixture(t,{adapter:{getState:async()=>stateReply(),reveal:()=>pending.promise}});await wait();
    f.open('gift-home');await f.controller.refresh();pending.resolve(reply('gift-home','live',{state:older,code:undefined}));await wait();
    assert.equal(f.widget('gift-home').shadowRoot.querySelector('button').dataset.state,'available');
    assert.equal(f.root().querySelector('.coupon'),null);assert.equal(f.action('copy'),null);assert.ok(f.action('retry'));
  }
});

test('verified redemption wins even if an available observation was requested later',async t=>{
  const pending=deferred();
  const f=fixture(t,{adapter:{getState:async()=>stateReply(),reveal:()=>pending.promise}});await wait();
  f.open('gift-home');await f.controller.refresh();pending.resolve(reply('gift-home','live',{state:'redeemed',code:undefined}));await wait();
  assert.equal(f.widget('gift-home').shadowRoot.querySelector('.status').textContent,'Claimed');assert.equal(f.root().querySelector('.coupon'),null);
});

test('clipboard failure after redemption does not refer to a removed code',async t=>{
  const pending=deferred(),f=fixture(t);await wait();f.open('gift-home');await wait();
  f.win.navigator.clipboard.writeText=()=>pending.promise;f.action('copy').click();
  f.adapter.getState=async()=>stateReply('live',[stateRow('gift-home','redeemed')]);await f.controller.refresh();
  pending.reject(Error('Permission denied'));await wait();assert.equal(f.root().querySelector('.live').textContent,'');
});

test('redeemed main prize retains its returned clue and exact configured terms',async t=>{
  const exactTerms='Configured checkout terms.\nNo additional invented conditions.';
  const f=fixture(t,{adapter:{getState:async()=>stateReply(),reveal:async args=>reply(args.prizeId,'live',{state:'redeemed',code:undefined,clue:{index:2,word:'SAMPLE'},terms:exactTerms})}});await wait();
  f.open('main-home');f.action('solve').click();await wait();
  assert.equal(f.root().querySelector('.coupon'),null);assert.equal(f.root().querySelector('.word').textContent,'SAMPLE');
  assert.equal(f.root().querySelector('.terms').textContent,exactTerms);assert.equal(f.widget('main-home').shadowRoot.querySelector('.status').textContent,'Claimed');
});

test('footer opening and flipping do not reveal; B-side runout emits the exact challenge once',async t=>{
  const f=fixture(t);await wait();f.open('footer-runout');
  assert.equal(f.calls.reveal.length,0);assert.equal(f.action('runout').disabled,true);
  f.action('runout').click();assert.equal(f.calls.reveal.length,0);
  f.action('flip').click();assert.equal(f.calls.reveal.length,0);assert.equal(f.action('runout').disabled,false);
  f.action('runout').click();f.action('runout')?.click();await wait();
  assert.equal(f.calls.reveal.length,1);assert.equal(f.calls.reveal[0].interaction,'read-b-side-runout');
  assert.deepEqual(f.calls.reveal[0].challenge,{side:'B',runout:true});assert.match(f.root().textContent,/A\$50/);
});

test('network failure allows retry without route or page changes',async t=>{
  let count=0;
  const f=fixture(t,{adapter:{getState:async()=>{throw Error('offline');},reveal:async args=>{if(++count===1)throw Error('offline');return reply(args.prizeId);}}});await wait();
  f.open('gift-home');await wait();assert.ok(f.action('retry'));assert.equal(f.root().querySelector('.coupon'),null);
  f.action('retry').click();await wait();assert.ok(f.root().querySelector('.coupon'));
  assert.equal(f.win.location.pathname,'/');assert.equal(f.doc.body.style.overflow,'auto');
});

test('closing during the main-object animation cancels its reveal',async t=>{
  const f=fixture(t);f.win.matchMedia=()=>({matches:false});await wait();
  f.open('main-home');f.action('solve').click();assert.equal(f.calls.reveal.length,0);
  assert.ok(f.root().querySelector('.is-opening'));f.action('close').click();await wait(420);
  assert.equal(f.calls.reveal.length,0);assert.equal(f.dialog(),null);
});

test('dialog Escape returns focus; ordinary clicks and page markup remain unmodified',async t=>{
  const f=fixture(t);await wait();let normal=0;
  const link=f.doc.querySelector('#ordinary');link.addEventListener('click',event=>{event.preventDefault();normal++;});
  link.click();assert.equal(normal,1);assert.equal(f.dialog(),undefined);
  const opener=f.widget('main-home').shadowRoot.querySelector('button');opener.focus();f.open('main-home');
  const event=new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true,cancelable:true});
  f.action('close').dispatchEvent(event);
  assert.equal(f.dialog(),null);assert.equal(f.widget('main-home').shadowRoot.activeElement,opener);
  assert.equal(f.doc.styleSheets.length,0);assert.equal(f.doc.body.style.overflow,'auto');assert.equal(link.textContent,'About');
});

test('preview uses in-memory key, visible TEST labels and actual disposable denomination',async t=>{
  const dom=new JSDOM('<main data-xt-hunt-slot="gift-home"></main>',{url:'https://www.crosstalkrecords.com/',pretendToBeVisual:true});
  const win=dom.window,calls=[];
  win.fetch=async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify(url.endsWith('/state')?stateReply('preview'):reply('gift-home','preview')),{headers:{'Content-Type':'application/json'}});};
  const controller=hunt.install(win,{enabled:true,mode:'preview',endpoint:'https://hunt.invalid'});t.after(()=>{controller.destroy();win.close();});await wait();
  assert.equal(calls.length,0);
  const widget=win.document.querySelector('[data-xt-hunt-owned=widget]');assert.match(widget.shadowRoot.textContent,/TEST/);widget.shadowRoot.querySelector('button').click();
  let modal=win.document.querySelector('[data-xt-hunt-owned=dialog]').shadowRoot;
  const input=modal.querySelector('input');assert.equal(input.type,'password');input.value='fixture-only-secret';modal.querySelector('[data-action=unlock]').click();await wait();
  assert.equal(modal.querySelector('input'),null);assert.match(modal.textContent,/Test code deducts A\$0\.01; launch prize A\$2/);
  assert.ok(calls.every(c=>c.options.headers['X-Hunt-Preview-Token']==='fixture-only-secret'));
  assert.equal(win.localStorage.length,0);assert.equal(win.sessionStorage.length,0);assert.ok(!JSON.stringify(controller.status()).includes('fixture-only-secret'));
  controller.setEnabled(false);controller.setEnabled(true);await wait();
  win.document.querySelector('[data-xt-hunt-owned=widget]').shadowRoot.querySelector('button').click();modal=win.document.querySelector('[data-xt-hunt-owned=dialog]').shadowRoot;
  assert.ok(modal.querySelector('input'));
});

test('HTTP adapter pins request policy and bounds replies, cancellation and timeout',async t=>{
  const dom=new JSDOM('',{url:'https://www.crosstalkrecords.com/'});const win=dom.window;t.after(()=>win.close());
  const requests=[];win.fetch=async(url,options)=>{requests.push({url,options});return new Response(JSON.stringify({schema:1}),{headers:{'Content-Type':'application/json'}});};
  const adapter=hunt.createHttpAdapter(win,'https://hunt.invalid','preview',{getPreviewToken:()=> 'fixture-key'});
  await adapter.reveal({prizeId:'footer-runout',interaction:'read-b-side-runout',challenge:{side:'B',runout:true}});
  const request=requests[0];assert.equal(request.url,'https://hunt.invalid/v1/reveal');
  assert.equal(request.options.credentials,'omit');assert.equal(request.options.redirect,'error');assert.equal(request.options.cache,'no-store');assert.equal(request.options.referrerPolicy,'no-referrer');
  assert.equal(request.options.headers['X-Hunt-Preview-Token'],'fixture-key');
  assert.deepEqual(JSON.parse(request.options.body),{campaign:hunt.CAMPAIGN,prizeId:'footer-runout',interaction:'read-b-side-runout',challenge:{side:'B',runout:true}});
  assert.throws(()=>hunt.createHttpAdapter(win,'http://hunt.invalid','live'));
  assert.throws(()=>hunt.createHttpAdapter(win,'https://user:pass@hunt.invalid','live'));
  const missing=hunt.createHttpAdapter(win,'https://hunt.invalid','preview');await assert.rejects(()=>missing.getState(),/Preview key/);
  win.fetch=async()=>new Response('x'.repeat(70000));await assert.rejects(()=>adapter.getState(),/too large/);
  const external=new win.AbortController();external.abort();await assert.rejects(()=>adapter.getState({signal:external.signal}),{name:'AbortError'});
  const nativeTimeout=win.setTimeout.bind(win);win.setTimeout=fn=>nativeTimeout(fn,5);
  win.fetch=async(url,options)=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(Error('aborted'),{name:'AbortError'})),{once:true}));
  await assert.rejects(()=>adapter.getState(),{name:'AbortError'});
});
