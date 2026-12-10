const test=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require(process.env.CROSSTALK_JSDOM_MODULE || 'jsdom');
const api=require('./essential-vinyl-v0.2.5-rc16.js');
function fixture(id,artist,title,genre='Rock',price=65,used=false){
 return {id:String(id),path:'/release/'+id+'/record',artist,title,image:'https://cdn.example.test/'+id+'.jpg',
 price,used,offerCount:1,offers:[{price,used}],genres:[genre],formats:['Vinyl','LP'],country:'Australia',year:'2026'};
}
const rows=[fixture(1,'Fleetwood Mac','Rumours'),fixture(2,'Radiohead','OK Computer','Rock',75),
 fixture(3,'DJ Shadow','Endtroducing','Hip Hop',50,true)];
function dom(href='https://www.crosstalkrecords.com/essential-vinyl',mobile=false){
 const page=new JSDOM('<!doctype html><html><body><header id="site-header"></header><main id="xt-essentials-page-root"></main></body></html>',{url:href});
 global.window=page.window;global.document=page.window.document;global.AbortController=page.window.AbortController;
 page.window.matchMedia=()=>({matches:mobile});return page;
}
function mounted(items=rows,href,mobile=false){const page=dom(href,mobile),shelf=api.buildShelf(items,{fullPage:true});document.querySelector('main').append(shelf);return {page,shelf};}
function change(input,value){input.value=value;input.dispatchEvent(new window.Event('change',{bubbles:true}));}
function shown(shelf){return [...shelf.querySelectorAll('.xt-essentials-card')].filter(card=>!card.hidden);}
function dispose(page,shelf){shelf?.xtBrowseCleanup?.();page.window.close();}
test('curated IDs, eligibility and offer-consistent condition/price filtering',()=>{
 const item={id:'1',type:'ReleaseItem',isForbiddenForSale:false,uri:'https://www.crosstalkrecords.com/release/1/x',
 data:{title:'Record',artists:[{name:'Artist'}],genres:['Rock'],formats:[{name:'Vinyl',descriptions:['LP']}],country:'UK',releaseDate:'2020-01-01',images:[{uri:'https://cdn.example.test/x.jpg'}]},
 listings:[{preOrder:false,secondHand:false,stock:{quantity:1},prices:{sale:80}},{preOrder:false,secondHand:true,stock:{quantity:1},prices:{sale:50}},{preOrder:false,secondHand:false,stock:{quantity:0},prices:{sale:20}}]};
 const row=api.normalize(item);assert.equal(row.year,'2020');assert.equal(row.offers.length,2);
 assert.equal(api.filterRows([row],{condition:'new',price:'60'}).length,0);
 const used=api.filterRows([row],{condition:'used',price:'60'})[0];assert.equal(used.price,50);assert.equal(used.used,true);
 assert.equal(api.selectRows({data:{items:[item,{...item,id:'2',uri:'/release/2/x'}]}},['1']).length,1);
 assert.equal(api.normalize({...item,isForbiddenForSale:true}),null);
});
test('homepage remains a compact curated shelf with no browse controls',()=>{
 const page=dom('https://www.crosstalkrecords.com/');
 const shelf=api.buildShelf(Array.from({length:15},(_,i)=>fixture(i+1,'Artist '+i,'Record '+i)),{pageReady:true});document.querySelector('main').append(shelf);
 assert.equal(shelf.querySelector('form'),null);assert.equal(shelf.querySelector('.xt-essentials-filter-toggle'),null);
 assert.equal(shown(shelf).length,12);assert.equal(shelf.querySelector('.xt-essentials-toggle').getAttribute('href'),'/essential-vinyl');
 dispose(page,shelf);
});
test('full page has real pick-scoped filters, search, sort and both views',()=>{
 const {page,shelf}=mounted();assert.equal(shelf.querySelector('.xt-essentials-filter-toggle').textContent.trim(),'Filters');
 assert.deepEqual([...shelf.querySelector('#xt-picks-genre').options].map(o=>o.value),['','Hip Hop','Rock']);
 assert.equal(shelf.querySelectorAll('.xt-essentials-view button').length,2);
 change(shelf.querySelector('#xt-picks-genre'),'Hip Hop');assert.equal(shown(shelf).length,1);
 assert.match(shown(shelf)[0].textContent,/DJ Shadow/);assert.equal(new URL(window.location.href).searchParams.get('xt_genre'),'Hip Hop');
 shelf.querySelector('.xt-essentials-clear').click();assert.equal(shown(shelf).length,3);
 const input=shelf.querySelector('#xt-picks-search');input.value='ok computer';
 shelf.querySelector('form').dispatchEvent(new window.Event('submit',{cancelable:true,bubbles:true}));
 assert.equal(shown(shelf).length,1);assert.match(shown(shelf)[0].textContent,/Radiohead/);dispose(page,shelf);
});
test('condition filtering displays the correct offer rather than the cheapest wrong condition',()=>{
 const mixed={...rows[0],price:40,used:true,offerCount:2,offers:[{price:40,used:true},{price:70,used:false}]};
 const {page,shelf}=mounted([mixed]);change(shelf.querySelector('#xt-picks-condition'),'new');
 assert.equal(shown(shelf)[0].querySelector('.xt-essentials-price').textContent,'A$70.00');
 assert.equal(shown(shelf)[0].querySelector('.xt-essentials-condition').textContent,'New');
 change(shelf.querySelector('#xt-picks-price'),'60');assert.equal(shown(shelf).length,0);assert.equal(shelf.querySelector('.xt-essentials-empty').hidden,false);
 shelf.querySelector('.xt-essentials-empty button').click();assert.equal(shown(shelf).length,1);dispose(page,shelf);
});
test('view mode only changes the product list and keeps URL context',()=>{
 const {page,shelf}=mounted(rows,'https://www.crosstalkrecords.com/essential-vinyl?campaign=x#browse-the-picks');
 const ancestors=[document.body,document.querySelector('main'),shelf,document.querySelector('header')].map(node=>node.outerHTML.match(/^[^>]+>/)[0]);
 [...shelf.querySelectorAll('.xt-essentials-view button')].find(b=>b.textContent==='List').click();
 assert.ok(shelf.querySelector('ul').classList.contains('xt-essentials-list-view'));
 assert.deepEqual([document.body,document.querySelector('main'),shelf,document.querySelector('header')].map(node=>node.outerHTML.match(/^[^>]+>/)[0]),ancestors);
 const url=new URL(window.location.href);assert.equal(url.searchParams.get('campaign'),'x');assert.equal(url.searchParams.get('xt_view'),'list');assert.equal(url.hash,'#browse-the-picks');
 dispose(page,shelf);
});
test('saved sort/filter/view restore and curator order remains stable',()=>{
 const {page,shelf}=mounted(rows,'https://www.crosstalkrecords.com/essential-vinyl?xt_sort=price-high&xt_view=list&xt_genre=Rock');
 assert.equal(shown(shelf).length,2);assert.match(shown(shelf)[0].textContent,/Radiohead/);assert.ok(shelf.querySelector('ul').classList.contains('xt-essentials-list-view'));
 shelf.querySelector('.xt-essentials-clear').click();change(shelf.querySelector('select.xt-essentials-sort'),'curator');
 assert.deepEqual(shown(shelf).map(c=>c.querySelector('.xt-essentials-artist').textContent),rows.map(r=>r.artist));
 window.history.replaceState(null,'','/essential-vinyl?xt_q=shadow&xt_view=list');window.dispatchEvent(new window.PopStateEvent('popstate'));
 assert.equal(shown(shelf).length,1);assert.match(shown(shelf)[0].textContent,/DJ Shadow/);dispose(page,shelf);
});
test('mobile drawer closes by Escape, restores focus and cannot leave a body lock after removal',()=>{
 const {page,shelf}=mounted(rows,undefined,true);document.body.style.overflow='clip';
 const open=shelf.querySelector('.xt-essentials-filter-toggle'),panel=shelf.querySelector('.xt-essentials-facets');open.click();
 assert.equal(panel.hidden,false);assert.equal(panel.getAttribute('aria-modal'),'true');assert.equal(document.body.style.overflow,'hidden');
 panel.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.equal(panel.hidden,true);assert.equal(document.body.style.overflow,'clip');assert.equal(document.activeElement,open);
 open.click();shelf.xtBrowseCleanup();assert.equal(document.body.style.overflow,'clip');dispose(page,shelf);
});
test('invalid filters and prices cannot distort initial curated results',()=>{
 const state=api.readBrowseState('https://www.crosstalkrecords.com/essential-vinyl?xt_genre=Invented&xt_price=-3&xt_sort=bogus&xt_view=bad',rows);
 assert.equal(state.genre,'');assert.equal(state.price,'');assert.equal(state.sort,'curator');assert.equal(state.view,'grid');assert.equal(api.filterRows(rows,state).length,3);
});
test('mobile keyboard resizing preserves the drawer; crossing the layout breakpoint closes it',()=>{
 const {page,shelf}=mounted(rows,undefined,true);
 let viewportIsMobile=true;window.matchMedia=()=>({matches:viewportIsMobile});
 const open=shelf.querySelector('.xt-essentials-filter-toggle'),panel=shelf.querySelector('.xt-essentials-facets');
 open.click();shelf.querySelector('#xt-picks-price').focus();
 window.dispatchEvent(new window.Event('resize'));
 assert.equal(panel.hidden,false);assert.equal(document.body.style.overflow,'hidden');
 assert.equal(document.activeElement,shelf.querySelector('#xt-picks-price'));
 viewportIsMobile=false;window.dispatchEvent(new window.Event('resize'));
 assert.equal(panel.hidden,true);assert.equal(document.body.style.overflow,'');
 dispose(page,shelf);
});
test('messy live metadata is trimmed, whitespace-normalised and deduplicated in options and matching',()=>{
 const item={id:'99',type:'ReleaseItem',isForbiddenForSale:false,uri:'/release/99/messy',
  data:{title:'Test',artists:[{name:'Test artist'}],genres:[' Rock','Rock ','Funk  / Soul'],
   formats:[{name:' Vinyl ',descriptions:[' Album','Album',' Reissue','Reissue',' Forest  Shadow',' Limited\tEdition','  ']}],
   country:' United  Kingdom ',releaseDate:'2020-01-01',images:[{uri:'https://cdn.example.test/test.jpg'}]},
  listings:[{preOrder:false,secondHand:false,stock:{quantity:1},prices:{sale:65}}]};
 const row=api.normalize(item);assert.ok(row);
 assert.deepEqual(row.genres,['Rock','Funk / Soul']);
 assert.deepEqual(row.formats,['Vinyl','Album','Reissue','Forest Shadow','Limited Edition']);
 assert.equal(row.country,'United Kingdom');
 const messy={...rows[0],genres:[' Rock '],formats:[' Album','Reissue ',' Limited  Edition'],country:' United  Kingdom '};
 const {page,shelf}=mounted([row,messy], 'https://www.crosstalkrecords.com/essential-vinyl?xt_format=%20Reissue');
 assert.deepEqual([...shelf.querySelector('#xt-picks-format').options].map(o=>o.value),['','Album','Forest Shadow','Limited Edition','Reissue']);
 assert.equal(shelf.querySelector('#xt-picks-format').value,'Reissue');assert.equal(shown(shelf).length,2);
 change(shelf.querySelector('#xt-picks-genre'),'Rock');change(shelf.querySelector('#xt-picks-country'),'United Kingdom');
 assert.equal(shown(shelf).length,2);
 change(shelf.querySelector('#xt-picks-format'),'Forest Shadow');assert.equal(shown(shelf).length,1);
 dispose(page,shelf);
});
