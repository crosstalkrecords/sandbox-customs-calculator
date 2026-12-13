/*
 * Run with Node 20+ and a local, unmodified Japanese collection script.
 *   node validation/japanese-navigation.cjs japanese-collection-browser-v0.1.2-rc3.js
 * No packages, network, or browser. This simulates CG replacing just its
 * #collection node in a persistent <main>. The injected section is external
 * to CG's page subtree and will persist unless the enhancement removes it.
 * Assumes trusted local code. Use same-tab browser tests as a separate
 * gate for actual platform event ordering, rendering and delivery.
 */
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const file = process.argv[2];
if (!file) throw Error('Supply a local Japanese collection JS file');
const source = fs.readFileSync(file, 'utf8');
console.log('Script SHA384', require('node:crypto').createHash('sha384').update(source).digest('base64'));
const base = 'https://www.crosstalkrecords.com';
const JP = '/collection/22/japanese-pressings';
const rootSelector = '[data-xt-japanese-browser]';
const GIFT = '/gift-cards', CUSTOM = '/crosstalk-customs';
const HIDE = 'data-xt-japanese-native-hidden', MOUNT = 'data-xt-japanese-mounted';
const sample = Array.from({length:48},(_,i)=>({
  id:String(i+1),type:'ReleaseItem',uri:'/release/'+(i+1)+'/album',
  data:{title:'Album '+i,artists:[{name:'Band'}],formats:[{name:'Vinyl',descriptions:['LP']}],genres:['Rock'],country:'Japan'},
  listings:[{stock:{quantity:1},prices:{sale:i+30}}]
}));
class Events {
  constructor(){this.listeners=new Map()}
  addEventListener(name,cb){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name).add(cb)}
  removeEventListener(name,cb){this.listeners.get(name)?.delete(cb)}
  fire(name,args={}){for(const cb of [...(this.listeners.get(name)||[])])cb({type:name,target:this,...args})}
}
// Use the real injected markup for control names and card counts. No layout.
function fixture({path=JP,api=false,mode='ready',mobile=false,nativeHidden=false}={}){
  const win=new Events(), watching=new Map(), jobs=[], calls=[], waits=[];
  let ticks=0;
  function changed(target,addedNodes,removedNodes){
    for(const [o,s] of watching){
      if(s.target!==target && !(s.subtree && s.target.contains(target))) continue;
      s.changes.push({type:'childList',target,addedNodes,removedNodes});
      if(s.changes.length===1)jobs.push(()=>{
        if(watching.get(o)===s && s.changes.length)o.cb(s.changes.splice(0),o);
      });
    }
  }
  class MutationObserver {
    constructor(cb){this.cb=cb}
    observe(target,opts){watching.set(this,{...opts,target,changes:[]})}
    disconnect(){watching.delete(this)}
  }
  class Element extends Events{
    constructor(name){
      super();this.localName=name;this.tagName=name.toUpperCase();this.nodeType=1;
      this.parentElement=null;this.children=[];this.attrs=new Map();this.style={overflow:''};this.textContent='';
      const tokens=new Set();
      this.classList={add:(...n)=>n.forEach(x=>tokens.add(x)),remove:(...n)=>n.forEach(x=>tokens.delete(x)),
        contains:n=>tokens.has(n),toggle(n,force=!tokens.has(n)){if(force)tokens.add(n);else tokens.delete(n);return !!force}};
    }
    get id(){return this.getAttribute('id')||''}
    set id(v){this.setAttribute('id',v)}
    get hidden(){return this.hasAttribute('hidden')}
    set hidden(v){this.toggleAttribute('hidden',v)}
    get isConnected(){return this===doc || !!this.parentElement?.isConnected}
    get parentNode(){return this.parentElement}
    get nextElementSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1]||null}
    get previousElementSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)-1]||null}
    get firstElementChild(){return this.children[0]||null}
    get lastElementChild(){return this.children.at(-1)||null}
    get childNodes(){return this.children}
    getAttribute(n){return this.attrs.get(n)??null}
    hasAttribute(n){return this.attrs.has(n)}
    setAttribute(n,v){this.attrs.set(n,String(v));if(n==='class')this.classList.add(...v.split(/\s+/))}
    removeAttribute(n){this.attrs.delete(n)}
    toggleAttribute(n,v=!this.hasAttribute(n)){if(v)this.setAttribute(n,'');else this.removeAttribute(n);return !!v}
    contains(el){return el===this || !!el?.parentElement && this.contains(el.parentElement)}
    matches(selector){
      return selector.split(',').some(raw=>{
        const chain=raw.trim().split(/\s*>\s*/);
        const s=chain.pop();
        if(chain.length&&!this.parentElement?.matches(chain.join('>')))return false;
        if(s.startsWith('#'))return s.slice(1)===this.id;
        if(s.startsWith('.'))return this.classList.contains(s.slice(1));
        const m=s.match(/^(\w*)\[([^=\]]+)(?:=['"]?([^'"\]]+)['"]?)?\]$/);
        if(m)return (!m[1]||m[1]===this.localName)&&this.hasAttribute(m[2])&&(m[3]===undefined||m[3]===this.getAttribute(m[2]));
        return s===this.localName;
      })
    }
    *descendants(){for(const child of this.children){yield child;yield* child.descendants()}}
    querySelectorAll(s){return [...this.descendants()].filter(x=>x.matches(s))}
    querySelector(s){for(const child of this.descendants())if(child.matches(s))return child;return null}
    focus(){doc.activeElement=this}
    click(){this.fire('click')}
    replaceChildren(...els){for(const x of [...this.children])x.remove();this.append(...els)}
    insertBefore(el,anchor){el.remove();el.parentElement=this;this.children.splice(anchor?this.children.indexOf(anchor):this.children.length,0,el);changed(this,[el],[]);return el}
    appendChild(el){return this.insertBefore(el,null)}
    append(...els){els.forEach(x=>this.appendChild(x))}
    before(el){this.parentElement.insertBefore(el,this)}
    remove(){
      const p=this.parentElement;if(!p)return;
      p.children.splice(p.children.indexOf(this),1);this.parentElement=null;changed(p,[],[this]);
    }
    replaceWith(el){this.before(el);this.remove()}
    set innerHTML(html){this.replaceChildren();this.insertAdjacentHTML('beforeend',html)}
    insertAdjacentHTML(pos,html){
      assert.equal(pos,'beforeend');const stack=[this];
      for(const token of html.matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>/gi)){
        if(token[1]){stack.pop();continue}
        const el=new Element(token[2]);
        for(const attr of token[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g))el.setAttribute(attr[1],attr[2]??'');
        stack.at(-1).appendChild(el);
        if(!['input','img','br','hr','meta','source','link'].includes(token[2]))stack.push(el);
      }
    }
  }
  const doc=new Element('document');doc.readyState='complete';
  doc.createElement=name=>new Element(name);doc.getElementById=id=>doc.querySelector('#'+id);
  doc.documentElement=doc.appendChild(new Element('html'));
  doc.head=doc.documentElement.appendChild(new Element('head'));
  doc.body=doc.documentElement.appendChild(new Element('body'));
  doc.body.style.overflow='auto';
  const main=doc.body.appendChild(new Element('main'));
  function host(id='collection'){const node=new Element('div');node.id=id;return node}
  const native=host();native.hidden=nativeHidden;main.append(native);
  const location=new URL(path,base);
  function change(_state,_title,href){
    location.href=new URL(href,location).href;
    win.navigation?.fire('currententrychange');
  }
  function navigate(href,pop=false){
    if(pop){location.href=new URL(href,location).href;win.navigation?.fire('currententrychange');win.fire('popstate')}
    else win.history.pushState({},'',href);
  }
  async function fetch(url,options){
    assert.equal(String(url),base+'/graphql');
    assert.equal(options.method,'POST');calls.push(options.signal);
    if(calls.length>6)throw Error('Repeated queries');
    if(mode==='pending'&&calls.length===1)await new Promise(done=>waits.push(done));
    if(mode==='fail'&&calls.length===1)throw Error('Test outage');
    const collectionItems = {
      collection: {id:22},
      items: mode === 'empty' ? [] : sample,
      pagination: {page:1, hasMore:false}
    };
    return {ok:true, json:async () => ({data:{collectionItems}})};
  }
  // Bounded task queue catches retry loops without relying on wall time.
  async function flush(){
    let passes=0;
    do{
      if(++passes>36||calls.length>6)throw Error('Did not settle. Requests '+calls.length);
      await new Promise(r=>setImmediate(r));
      for(const cb of jobs.splice(0))cb();
    }while(jobs.length||passes<3);
  }
  function frame(cb){
    const task = {live:true};
    jobs.push(() => {if(task.live) cb(++ticks)});
    return task;
  }
  function timer(cb,ms){const item={live:true};if(ms<1000)jobs.push(()=>{if(item.live)cb()});return item}
  Object.assign(win,{location,document:doc,history:{state:{},pushState:change,replaceState:change},matchMedia:()=>({matches:mobile}),
    fetch,MutationObserver,requestAnimationFrame:frame,cancelAnimationFrame(task){if(task)task.live=false},setTimeout:timer,clearTimeout(item){if(item)item.live=false}});
  if(api)win.navigation=new Events();
  vm.runInNewContext(source, {
    ...win, window:win, module:{exports:{}}, history:win.history, URL, URLSearchParams,
    AbortController, AbortSignal, console, queueMicrotask, Element, HTMLElement:Element
  }, {filename:file, timeout:1500});
  const roots=()=>doc.querySelectorAll(rootSelector);
  function loaded(target=native,size=24) {
    assert.equal(roots().length,1,'expected one Japanese browser on the collection');
    assert.equal(roots()[0].querySelectorAll('.xt-card').length,size,'Japanese grid size');
    assert.ok(target.hasAttribute(MOUNT)&&target.hasAttribute(HIDE),'native replacement not active');
  }
  function clean(target=native,expectedHidden=nativeHidden){
    assert.equal(roots().length,0,'Japanese Pressings still mounted on '+location.pathname);
    assert.equal(target.hasAttribute(MOUNT)||target.hasAttribute(HIDE),false,'native markers not released');
    assert.equal(target.hidden,expectedHidden,'native visibility not restored');
    assert.equal(doc.body.style.overflow,'auto','drawer left page locked');
  }
  return {doc,main,win,host,native,roots,loaded,clean,navigate,calls,flush,release:()=>waits.splice(0).forEach(f=>f())};
}

// Every case starts from a fresh VM. All steps inside a case share that VM.
const cases=[];
function check(label,options,run){cases.push({label,options,run})}
for(const route of [GIFT,CUSTOM,'/','/used-vinyl','/newsealed-vinyl','/collection/14/new-arrivals-sealed','/release/1/album']){
  check('same main to '+route,{},async t=>{
    t.loaded();const dest=t.host(route.startsWith('/collection/')?'collection':'article');
    t.navigate(route);t.native.replaceWith(dest);await t.flush();
    t.clean();assert.deepEqual(t.main.children.map(e=>e.id),[dest.id],'unexpected sibling before '+route);
    assert.equal(dest.hidden,false);assert.equal(t.calls.length,1);
  });
}
check('native removed before URL changes',{},async t=>{
  t.loaded();t.native.remove();await t.flush();t.clean();
  t.navigate(CUSTOM);t.main.append(t.host('article'));await t.flush();t.clean();
});
check('native replaced on the same path',{},async t=>{
  t.loaded();const next=t.host();t.native.replaceWith(next);await t.flush();
  t.loaded(next);assert.equal(t.calls.length,2);assert.equal(t.native.hasAttribute(MOUNT),false);
});
check('Navigation API only, native reused',{api:true},async t=>{
  t.loaded();t.navigate(GIFT);await t.flush();t.clean();
  t.navigate(JP);await t.flush();t.loaded();
});
check('popstate only, native reused',{},async t=>{
  t.loaded();t.navigate(CUSTOM,true);await t.flush();t.clean();
  t.navigate(JP+'?xt_view=list&xt_shown=48',true);await t.flush();t.loaded(t.native,48);
  assert.ok(t.roots()[0].querySelector('.xt-grid').classList.contains('xt-list'));
});
check('new native then late path change',{api:true},async t=>{
  t.loaded();const next=t.host();t.native.replaceWith(next);await t.flush();
  t.navigate('/collection/14/new-arrivals-sealed');await t.flush();t.clean(next);
});
check('leave while opening a mobile filter',{mobile:true},async t=>{
  t.loaded();t.roots()[0].querySelector('.xt-filter-toggle').click();
  assert.equal(t.doc.body.style.overflow,'hidden');
  t.navigate(CUSTOM);t.native.replaceWith(t.host('article'));await t.flush();t.clean();
});
check('response arrives after leaving',{mode:'pending'},async t=>{
  assert.equal(t.calls.length,1);t.navigate(GIFT);t.native.replaceWith(t.host('article'));await t.flush();
  t.release();await t.flush();t.clean();assert.equal(t.calls[0].aborted,true);
});
check('late response cannot take over next visit',{mode:'pending',api:true},async t=>{
  t.navigate(GIFT);t.native.replaceWith(t.host('article'));await t.flush();
  const next=t.host();t.main.children.at(-1).replaceWith(next);t.navigate(JP,true);await t.flush();
  t.release();await t.flush();t.loaded(next);assert.equal(t.calls.length,2);
});
check('query error falls back and permits later retry',{mode:'fail'},async t=>{
  t.clean();t.main.append(t.host('other'));await t.flush();t.clean();assert.equal(t.calls.length,1,'retried on unrelated update');
  t.navigate(GIFT);t.native.replaceWith(t.host('article'));await t.flush();
  t.navigate(JP,true);const next=t.host();t.main.querySelector('#article').replaceWith(next);await t.flush();
  t.loaded(next);assert.equal(t.calls.length,2);
});
check('direct page 2 keeps the native collection',{path:JP+'?page=2'},async t=>{
  t.clean();assert.equal(t.calls.length,0);
});
check('wrong collection stays native',{path:'/collection/14/new-arrivals-sealed'},async t=>{
  t.clean();assert.equal(t.calls.length,0);
});
check('same-path list and more persist, no refetch',{api:true,path:JP+'/'},async t=>{
  t.loaded();const root=t.roots()[0];
  root.querySelector('[data-view="list"]').click();await t.flush();
  root.querySelector('.xt-more').click();await t.flush();
  assert.equal(t.win.location.searchParams.get('xt_view'),'list');
  assert.equal(t.win.location.searchParams.get('xt_shown'),'48');t.loaded(t.native,48);
  assert.equal(t.calls.length,1);assert.equal(root,t.roots()[0]);
});
check('four round trips, no stacking or listener growth',{api:true},async t=>{
  const n=t.win.listeners.get('popstate')?.size;
  for(let i=0;i<4;i++){
    t.loaded();t.navigate(i%2?CUSTOM:GIFT);t.native.replaceWith(t.host('article'));await t.flush();t.clean();
    t.navigate(JP,true);t.main.querySelector('#article').replaceWith(t.native);await t.flush();
  }
  t.loaded();assert.equal(t.calls.length,5);
  assert.equal(t.win.listeners.get('popstate')?.size,n);
});

// Restoration, error handling and deferred responses.
check('orphan section after external removal',{},async t=>{
  t.loaded();t.roots()[0].remove();await t.flush();
  if(t.roots().length)t.loaded();else t.clean();
});
check('pre-hidden native status restored',{nativeHidden:true},async t=>{
  t.loaded();t.navigate(GIFT);t.native.replaceWith(t.host('article'));await t.flush();t.clean();
});
check('same native to page two via popstate',{},async t=>{
  t.loaded();t.navigate(JP+'?page=2',true);await t.flush();t.clean();
});
check('failed query and back does not lock out same native',{mode:'fail',api:true},async t=>{
  t.clean();t.navigate(GIFT);await t.flush();t.clean();
  t.navigate(JP,true);await t.flush();t.loaded();
});
check('failed query no idle retry on pageshow',{mode:'fail',api:true},async t=>{
  t.clean();t.win.fire('pageshow',{persisted:false});await t.flush();
  assert.equal(t.calls.length,1,'non-persisted pageshow retry');
});
check('entire main replaced after collection settled',{},async t=>{
  t.loaded();const next=t.host('article');const dest=t.host('main');
  t.main.replaceWith(dest);dest.append(next);t.navigate(GIFT);await t.flush();
  t.clean();
});
check('cross application filter lock ownership',{},async t=>{
  t.loaded();t.doc.body.style.overflow='hidden';t.navigate(GIFT);
  t.native.replaceWith(t.host('article'));await t.flush();
  assert.equal(t.doc.body.style.overflow,'hidden');
});
check('same native node becomes Japanese on navigation',{api:true,path:'/collection/14/new-arrivals-sealed'},async t=>{
  t.clean();t.navigate(JP);await t.flush();t.loaded();
});
check('same tab back after popstate before dom arrives',{},async t=>{
  t.loaded();t.navigate(GIFT);const gift=t.host('article');t.native.replaceWith(gift);await t.flush();t.clean();
  t.navigate(JP,true);await t.flush();assert.equal(t.roots().length,0);
  gift.replaceWith(t.native);await t.flush();t.loaded();
});
check('native removed during pending load then reuses node',{api:true,mode:'pending'},async t=>{
  t.native.remove();await t.flush();t.clean();
  t.main.append(t.native);await t.flush();t.loaded();assert.ok(t.calls[0].aborted);
  t.release();await t.flush();t.loaded();assert.equal(t.calls.length,2);
});

// Use the same main throughout. Keep old native nodes for restoration checks.
// These are DOM fixtures, they do not open or submit anything at these URLs.
const trips = [
  ['recorded gift and custom sequence', ['/', GIFT, CUSTOM]],
  ['retail navigation', ['/shop-all', '/used-vinyl', '/newsealed-vinyl', '/essential-vinyl']],
  ['other header links', ['/audio-technica-turntables', '/merch', '/contact-us']],
  ['other collections', ['/collection/2/new-arrivals-used', '/collection/14/new-arrivals-sealed']],
  ['record and gift product links', ['/release/1/album', '/product/1782705256/crosstalk-records-crosstalk-records-gift-voucher']],
  ['search and cart', ['/search?term=test', '/basket']],
  ['footer and return home', ['/shipping', '/contact-us', '/']]
];

function pageHost(t, path) {
  if (path.startsWith('/collection/')) return t.host('collection');
  if (path.startsWith('/release/') || path.startsWith('/product/')) return t.host('product');
  if (path.startsWith('/search?')) return t.host('search');
  if (path === '/basket') return t.host('basket');
  return t.host('article');
}

for (const [name, paths] of trips) {
  for (const api of [false, true]) {
    check(name + (api ? ' with Navigation API' : ' with DOM fallback'), {api}, async t => {
      let page = t.native;
      t.loaded();
      // The initial shell survives every navigation. Only the page subtree changes.
      for (const path of paths) {
        const next = pageHost(t, path);
        t.navigate(path);
        page.replaceWith(next);
        await t.flush();
        t.clean();
        assert.equal(t.main.children.length, 1, 'leaked content on ' + path);
        assert.equal(t.main.firstElementChild, next);
        assert.ok(!next.hidden && !next.hasAttribute(HIDE) && !next.hasAttribute(MOUNT));
        assert.equal(t.win.location.href, base + path);
        assert.equal(t.calls.length, 1, 'queried Japanese stock on ' + path);
        page = next;
      }
      // Back to the same collection node with a saved view, then forward again.
      t.navigate(JP + '?xt_view=list&xt_shown=48', true);
      page.replaceWith(t.native);
      await t.flush();
      t.loaded(t.native, 48);
      assert.ok(t.roots()[0].querySelector('.xt-grid').classList.contains('xt-list'));
      assert.equal(t.calls.length, 2, 'only the initial visit and the new visit should request inventory');
      t.navigate(paths[0], true);
      t.native.replaceWith(pageHost(t, paths[0]));
      await t.flush();
      t.clean();
      assert.equal(t.calls.length, 2, 'only the initial visit and the new visit should request inventory');
    });
  }
}
check('stale controls cannot rewrite gift URL', {}, async t => {
  t.loaded();
  const old = t.roots()[0];
  t.navigate(GIFT);
  t.native.replaceWith(t.host('article'));
  old.querySelector('[data-view="list"]').click();
  await t.flush();
  assert.equal(t.win.location.href, base + GIFT);
  t.clean();
});
check('persisted pageshow observes a changed route', {}, async t => {
  t.loaded();
  t.win.location.href = base + GIFT;
  t.win.fire('pageshow', {persisted:true});
  await t.flush();
  t.clean();
});
check('empty response shows no matches, no endless loading', {mode:'empty'}, async t => {
  assert.equal(t.calls.length, 1);
  assert.equal(t.roots().length, 1);
  const root = t.roots()[0];
  assert.match(root.querySelector('.xt-message').textContent, /no records/i);
  assert.equal(root.querySelector('.xt-grid').children.length, 0);
  assert.equal(root.querySelector('.xt-more').hidden, true);
});
check('page two with explicit browse parameters stays enhanced',
      {path: JP + '?page=2&xt_shown=48&xt_view=list'}, async t => {
  t.loaded(t.native, 48);
  assert.ok(t.roots()[0].querySelector('.xt-grid').classList.contains('xt-list'));
});

(async()=>{
  let passed=0;
  for (const {label, options, run} of cases) {
    try {
      const t = fixture(options);
      await t.flush();
      await run(t);
      passed++;
      console.log('PASS', label);
    }
    catch (error) {
      console.error('FAIL', label, '-', error.stack.slice(0, 470));
    }
  }
  console.log(passed+'/'+cases.length+' passed (offline DOM simulation)');
  if(passed!==cases.length)process.exitCode=1;
})();
