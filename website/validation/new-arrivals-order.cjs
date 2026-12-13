// Standalone regression test for the deployed order and presentation logic.
// Uses synthetic offers only. Run with node new-arrivals-order.cjs.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
// Only public, immediately purchasable records cross the service boundary.
// Distinguish multiple copies with stable opaque fingerprints, not listing IDs.
function pack(items,secondHand,now) {
  const unique=new Set(),offers=new Set(),rows=[];
  for(const item of items){
    const id=String(item.id);
    if(!/^\d{1,17}$/.test(id)||unique.has(id))throw Error('Malformed or repeated release');
    unique.add(id);
    if(item.type!=='ReleaseItem'||item.isForbiddenForSale||!item.data.formats.some(f=>f.name==='Vinyl'))continue;
    const live=[];
    let newest=0;
    for(const l of item.listings){
      if(l.secondHand!==secondHand||l.preOrder||!(l.stock?.quantity===null||Number.isSafeInteger(l.stock?.quantity)&&l.stock.quantity>0)||
        !Number.isFinite(l.prices?.sale)||l.prices.sale<0) continue;
      const stamp=String(l.available||'');
      const ms=/^\d{10,13}$/.test(stamp)?Number(stamp)*(stamp.length===10?1000:1):Date.parse(stamp);
      if(Number.isFinite(ms)&&ms>now) continue;
      const lid=String(l.id??'');
      if(!lid||lid.length>128||offers.has(lid))throw Error('Malformed or repeated listing');
      offers.add(lid);
      live.push(createHash('sha256').update('vinyl-v1/'+id+'/'+lid).digest('hex').slice(0,24));
      if(Number.isFinite(ms))newest=Math.max(ms,newest);
    }
    if(live.length)rows.push({id,live,newest});
  }
  rows.sort((a,b)=>b.newest-a.newest||a.id.localeCompare(b.id,'en',{numeric:true}));
  return rows.map(r=>[r.id,r.live.sort()]);
}
function rankPacked(previous,batches,initial,now) {
  if(!batches||batches.schema!==1||!Number.isSafeInteger(batches.at)||
     batches.at>now+30000||batches.at<now-12*60000)throw Error('Invalid observation');
  if(previous&&(previous.schema!==1||!Number.isSafeInteger(previous.at)||previous.at>batches.at||!previous.offers))throw Error('Invalid history');
  const next={schema:1,at:batches.at,used:[],sealed:[],offers:{}};
  for(const k of ['used','sealed']){
    const ids=previous?previous[k]:initial[k],pairs=batches[k], prior=new Set(ids);
    const validId=id=>typeof id==='string'&&/^\d{1,17}$/.test(id);
    const validFp=fp=>typeof fp==='string'&&/^[a-f0-9]{24}$/.test(fp);
    if(!Array.isArray(ids)||ids.length!==prior.size||!ids.every(validId)||!Array.isArray(pairs)||
      pairs.length<(k==='used'?400:200)||pairs.length>3200||pairs.length<ids.length*.85)throw Error('Partial observation');
    const newIds=[],retained=new Set(),offers=new Set();
    for(const [id,nowLive] of pairs){
      const key=k+':'+id;
      if(!validId(id)||next.offers[key]||!Array.isArray(nowLive)||nowLive.length===0||
        nowLive.length>200||!nowLive.every(validFp))throw Error('Invalid row');
      for(const fp of nowLive){if(offers.has(fp))throw Error('Repeated offer');offers.add(fp)}
      const last=previous?.offers[key];
      if(previous&&prior.has(id)&&(!Array.isArray(last)||!last.length||!last.every(validFp)))throw Error('Invalid previous offers');
      const fresh=!prior.has(id)||Boolean(last&&nowLive.some(x=>!last.includes(x)));
      if(fresh)newIds.push(id);else retained.add(id);
      next.offers[key]=nowLive;
    }
    if(newIds.length>Math.max(450,ids.length*.60))throw Error('Unusual turnover');
    next[k]=[...newIds,...ids.filter(id=>retained.has(id))];
  }
  return next;
}
function publicRank(s) {return {schema:1,at:s.at,used:s.used,sealed:s.sealed}}

const rankSnapshot=(prev,samples,seed,at)=>rankPacked(prev,{schema:1,at,used:pack(samples.used,true,at),sealed:pack(samples.sealed,false,at)},seed,at);
const ids=offset=>Array.from({length:600},(_,i)=>String(offset+i));
const seed={used:ids(7000000000),sealed:ids(8000000000)};
function offer(id,used=true,q=1){return {id:'44'+id,secondHand:used,preOrder:false,available:'2021-01-01T10:00:00Z',stock:{quantity:q},prices:{sale:50}}}
const rec=(id,u=true)=>({id,type:'ReleaseItem',data:{formats:[{name:'Vinyl'}]},listings:[offer(id,u)]});
const samples={used:seed.used.map(i=>rec(i)),sealed:seed.sealed.map(i=>rec(i,false))};
let tick=Date.now();const run=(prev,s=samples)=>rankSnapshot(prev,s,seed,++tick);
let a=run(null);assert.deepEqual(a.used,seed.used);assert.deepEqual(a.sealed,seed.sealed);
const source=structuredClone(samples);
for(const c of ['sealed','used'])for(const r of samples[c].reverse()){r.data.image='changed';r.listings[0].prices.sale=25;r.listings[0].stock.quantity=4;r.listings[0].available='2026-12-01T00:00:00Z'}
let b=run(a);assert.deepEqual(b.used,a.used);assert.deepEqual(b.sealed,a.sealed);
const x=samples.used[0],y=samples.sealed[0];
x.listings[0].stock.quantity=0;y.listings[0].stock.quantity=0;let c=run(b);
assert(!c.used.includes(x.id)&&!c.sealed.includes(y.id));
x.listings[0].stock.quantity=1;y.listings[0].stock.quantity=1;let d=run(c);
assert.equal(d.used[0],x.id);assert.equal(d.sealed[0],y.id);
const extra=rec('999999999995');samples.used.push(extra);
let e=run(d);assert.equal(e.used[0],extra.id);
samples.used[14].listings.push(offer('9977554433'));let f=run(e);assert.equal(f.used[0],samples.used[14].id);
assert.deepEqual(Object.keys(publicRank(f)),['schema','at','used','sealed']);
for(const change of [r=>r.listings[0].preOrder=true,r=>r.isForbiddenForSale=true,r=>r.listings[0].secondHand=false,r=>r.listings[0].stock.quantity=0,r=>r.listings[0].available='2099-01-01',r=>r.data.formats=[{name:'CD'}]]){
 let t=structuredClone(samples);change(t.used[0]);assert(!run(f,t).used.includes(t.used[0].id))}
assert.throws(()=>run(f,{...samples,used:samples.used.slice(0,420)}));
assert.throws(()=>run(f,{...samples,used:[...samples.used,x]}));
assert.throws(()=>run({...f,offers:{}}));
console.log('PASS baseline, stable metadata & quantities, both restocks, new publication, extra listing, public fields, 6 eligibility exclusions, partial/duplicate/corrupt rejection');

const extraChecks={schema:1,at:tick,used:pack(samples.used,true,tick),sealed:pack(samples.sealed,false,tick)};
assert.throws(()=>rankPacked(f,extraChecks,seed,tick+14*60000));
assert.throws(()=>rankPacked(f,extraChecks,seed,tick-60000));
const removed=structuredClone(samples);removed.used[14].listings.pop();
const g=run(f,removed);assert.deepEqual(g.used,f.used);
assert.deepEqual(run(g).used[0],samples.used[14].id);
const repriced=structuredClone(samples);repriced.sealed[59].listings[0].prices.sale++;
repriced.sealed[59].data.images=['new cover'];
assert.deepEqual(run(f,repriced).sealed,f.sealed);
console.log('PASS stale/future timestamps, multiple copies, unchanged availability after repricing and cover changes');
