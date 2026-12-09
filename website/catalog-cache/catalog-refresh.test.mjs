import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import old from '../shop-all-browser-v0.1.4-rc5.js';

const source = readFileSync(new URL('./catalog-refresh.ts', import.meta.url), 'utf8')
  .replace("import { S3Client } from 'bun';", '');
const { buildIndex } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
function item(id, price=30) {
  return { id:String(id), uri:`https://www.crosstalkrecords.com/release/${id}/a-record`, type:'ReleaseItem',
    data:{title:'A Record',artists:[{name:'An Artist'}],formats:[{name:'Vinyl',descriptions:['LP']}],
      genres:['Rock'],country:'Australia',images:[]},
    listings:[{id:String(id),secondHand:false,prices:{sale:price},stock:{quantity:1}}] };
}
test('complete snapshot preserves the client row schema and ordered pages', async () => {
  const calls=[];
  const snapshot=await buildIndex(async number=>{
    calls.push(number);
    const start=(number-1)*100+1;
    return {items:Array.from({length:number<3?100:3},(_,i)=>item(start+i)),
      pagination:{page:number,hasMore:number<3}};
  });
  assert.deepEqual(calls,[1,2,3,4,5,6,7]); // Bounded concurrency can request ahead.
  assert.equal(snapshot.rows.length,203);
  assert.equal(snapshot.rawCount,203);
  assert.equal(snapshot.pages,3);
  assert.equal(snapshot.schema,1);
  assert.deepEqual(snapshot.rows[0],old.normalize(item(1),0));
  assert.equal(snapshot.rows.at(-1).id,'203');
});
test('duplicate or truncated scans never produce a published snapshot', async () => {
  await assert.rejects(buildIndex(async number=>({items:[item(1)],
    pagination:{page:number,hasMore:number<2}})),/changed during scan/);
  await assert.rejects(buildIndex(async number=>({items:[],
    pagination:{page:number,hasMore:true}})),/incomplete/);
});
