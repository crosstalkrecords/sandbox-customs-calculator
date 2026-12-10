/* Crosstalk Records — isolated homepage records shelf.
 * The native 2026 Collection remains the fallback.
 * Reads the public, same-origin Common Ground Client API; it never changes stock,
 * listings, collection membership, basket, checkout or shared Article content.
 */
((host, factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.start, { once: true });
    else api.start();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';
  const VERSION = '0.2.5-rc16';
  const NATIVE_2026_PATH = '/collection/20/2026-releases';
  const PAGE_PATH = '/essential-vinyl';
  const PAGE_ROOT_ID = 'xt-essentials-page-root';
  const HIDDEN_NATIVE = 'xt-essentials-native-hidden';
  const NATIVE_FALLBACK = 'xt-essentials-native-fallback';
  const HIDDEN_FALLBACK = 'xt-essentials-fallback-hidden';
  const LOADING_TEXT = 'Loading records… You can also use Search in the site header.';
  const FAILURE_TEXT = 'The current selection could not load. Use Search in the site header to browse records.';
  const STYLE_ID = 'xt-essentials-style';
  const INITIAL_VISIBLE = 12;
  const MIN_VALID = 8;
  // Owner-editable order. These are release IDs, not sales ranks. The runtime
  // uses fresh eligible offers and artwork; stale IDs disappear from this shelf.
  const IDS = Object.freeze([
    '33388397','8664384','29987029','26806592','2323894','2449546',
    '5876465','22739777','17432941','24557318','14270021','1971075',
    '7408367','1517028','9376862','28423303','24763709','24028367',
    '22814468','11321599','12127942','2848009','4894112565','25012213',
    '5217758759','20599078','7142504451','9810328','13381175','6536984'
  ]);
  const PRODUCT_HOSTS = new Set([
    'crosstalkrecords.com', 'www.crosstalkrecords.com', 'crosstalk-records.common-ground.io'
  ]);
  const QUERY = `query CrosstalkEssentials($ids: [ID]!) {
    items(ids: $ids) {
      id uri type isForbiddenForSale
      data { title country genres releaseDate artists { name } images { uri } formats { name descriptions } }
      listings { secondHand preOrder prices { sale } stock { quantity } }
    }
  }`;

  function safeProductPath(value, expectedId) {
    try {
      const url = new URL(value, 'https://www.crosstalkrecords.com');
      const match = url.pathname.match(/^\/release\/(\d+)(?:\/[^?#]*)?\/?$/i);
      if (url.protocol !== 'https:' || url.username || url.password || url.port ||
          !PRODUCT_HOSTS.has(url.hostname) || !match || match[1] !== String(expectedId)) return null;
      return url.pathname;
    } catch { return null; }
  }
  function safeImageURL(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password ||
          /\/MissingItem_[^/]*\.(?:jpe?g|png|webp)$/i.test(url.pathname)) return null;
      return url.toString();
    } catch { return null; }
  }
  function normalize(item) {
    if (item?.type !== 'ReleaseItem' || item.isForbiddenForSale || !/^\d+$/.test(String(item.id))) return null;
    const id = String(item.id), path = safeProductPath(item.uri, id);
    const title = String(item.data?.title || '').trim();
    const artist = (Array.isArray(item.data?.artists) ? item.data.artists : [])
      .map(x => String(x?.name || '').trim()).filter(Boolean).join(', ');
    const vinyl = Array.isArray(item.data?.formats) && item.data.formats.some(format =>
      [format?.name, ...(Array.isArray(format?.descriptions) ? format.descriptions : [])]
        .some(value => cleanFacet(value).toLowerCase() === 'vinyl'));
    const image = (Array.isArray(item.data?.images) ? item.data.images : [])
      .map(x => safeImageURL(x?.uri)).find(Boolean);
    if (!path || !title || !artist || !vinyl || !image) return null;
    // Common Ground uses null for untracked, always-available stock; missing
    // stock information is not the same thing. 'available' is a date field.
    const offers = (Array.isArray(item.listings) ? item.listings : []).filter(listing => {
      const quantity = listing?.stock?.quantity;
      return listing?.preOrder === false && typeof listing.secondHand === 'boolean' &&
        (quantity === null || (Number.isInteger(quantity) && quantity > 0)) &&
        Number.isFinite(listing?.prices?.sale) && listing.prices.sale >= 0;
    }).sort((a, b) => a.prices.sale - b.prices.sale ||
      Number(a.secondHand) - Number(b.secondHand));
    if (!offers.length) return null;
    const date = item.data?.releaseDate ? new Date(item.data.releaseDate) : null;
    const year = date && Number.isFinite(date.getTime()) ? date.getUTCFullYear() : null;
    return { id, path, title, artist, image, price: offers[0].prices.sale,
      used: offers[0].secondHand === true, offerCount: offers.length,
      offers: offers.map(offer => ({ price: offer.prices.sale, used: offer.secondHand })),
      genres: [...new Set((Array.isArray(item.data?.genres) ? item.data.genres : []).map(cleanFacet).filter(Boolean))],
      formats: [...new Set(item.data.formats.flatMap(format => [format?.name,
        ...(Array.isArray(format?.descriptions) ? format.descriptions : [])]).map(cleanFacet).filter(Boolean))],
      country: cleanFacet(item.data?.country),
      year: Number.isInteger(year) && year >= 1800 && year <= 2100 ? String(year) : '' };
  }
  function selectRows(body, ids = IDS) {
    if (body?.errors?.length || !Array.isArray(body?.data?.items)) throw Error('Common Ground item response invalid');
    const byId = new Map(body.data.items.map(item => [String(item?.id), normalize(item)]));
    return ids.map(id => byId.get(String(id))).filter(Boolean);
  }
  function sortRows(rows, key = 'curator') {
    const collator = new Intl.Collator('en-AU', { sensitivity: 'base', numeric: true });
    const compareText = (a, b) => collator.compare(a.artist, b.artist) ||
      collator.compare(a.title, b.title);
    return rows.map((row, index) => ({ row, index })).sort((a, b) => {
      if (key === 'artist' || key === 'artist-az') return compareText(a.row, b.row) || a.index - b.index;
      if (key === 'artist-za') return compareText(b.row, a.row) || a.index - b.index;
      if (key === 'title-az') return collator.compare(a.row.title, b.row.title) || compareText(a.row,b.row) || a.index - b.index;
      if (key === 'title-za') return collator.compare(b.row.title, a.row.title) || compareText(a.row,b.row) || a.index - b.index;
      if (key === 'price-low') return a.row.price - b.row.price ||
        compareText(a.row, b.row) || a.index - b.index;
      if (key === 'price-high') return b.row.price - a.row.price ||
        compareText(a.row, b.row) || a.index - b.index;
      return a.index - b.index;
    }).map(entry => entry.row);
  }
  const BROWSE_SORTS = ['curator','artist-az','artist-za','title-az','title-za','price-low','price-high'];
  const BROWSE_FIELDS = {
    genre: ['Genre', 'Any genre'], format: ['Format / edition', 'Any format / edition'],
    year: ['Release year', 'Any release year'], country: ['Country', 'Any country'],
    condition: ['Condition', 'Any condition']
  };
  const BROWSE_PARAMS = ['q','genre','format','year','country','condition','price','sort','view'];
  function cleanFacet(value) {
    return typeof value === 'string' ? value.replace(/\s+/g,' ').trim() : '';
  }
  function browseChoices(rows) {
    const collator = new Intl.Collator('en-AU', {sensitivity:'base',numeric:true});
    const unique = values => [...new Set(values.map(cleanFacet).filter(Boolean))].sort(collator.compare);
    return {genre: unique(rows.flatMap(row=>row.genres||[])),
      format: unique(rows.flatMap(row=>row.formats||[])).filter(x=>x.toLowerCase()!=='vinyl'),
      year: unique(rows.map(row=>row.year)).reverse(), country: unique(rows.map(row=>row.country)),
      condition: ['new','used'].filter(value=>rows.some(row=>(row.offers||[{used:row.used}])
        .some(offer=>offer.used === (value==='used'))))};
  }
  function readBrowseState(href, rows = []) {
    const params = new URL(href, 'https://www.crosstalkrecords.com').searchParams;
    const state = {q:(params.get('xt_q')||'').trim().slice(0,100),
      genre:'',format:'',year:'',country:'',condition:'',price:'',sort:'curator',view:'grid'};
    const choices = browseChoices(rows);
    for (const key of Object.keys(BROWSE_FIELDS)) {
      const value=cleanFacet(params.get('xt_'+key));
      if (value && choices[key].includes(value)) state[key]=value;
    }
    const price=params.get('xt_price');
    if (price && Number.isFinite(Number(price)) && Number(price)>=0 && Number(price)<=100000)
      state.price=String(Number(price));
    let sort=params.get('xt_sort');
    if(sort==='artist')sort='artist-az';
    if(BROWSE_SORTS.includes(sort))state.sort=sort;
    if(params.get('xt_view')==='list')state.view='list';
    return state;
  }
  function browseURL(href, state) {
    const url=new URL(href,'https://www.crosstalkrecords.com');
    for(const key of BROWSE_PARAMS) {
      url.searchParams.delete('xt_'+key);
      if(state[key] && !(key==='sort'&&state[key]==='curator') && !(key==='view'&&state[key]==='grid'))
        url.searchParams.set('xt_'+key,String(state[key]));
    }
    return url.pathname+url.search+url.hash;
  }
  function filterRows(rows, state) {
    const terms=String(state.q||'').toLocaleLowerCase('en-AU').split(/\s+/).filter(Boolean);
    return rows.flatMap(row=> {
      const search=(row.artist+' '+row.title).toLocaleLowerCase('en-AU');
      if(terms.some(term=>!search.includes(term)) ||
        state.genre && !(row.genres||[]).some(value=>cleanFacet(value)===cleanFacet(state.genre)) ||
        state.format && !(row.formats||[]).some(value=>cleanFacet(value)===cleanFacet(state.format)) ||
        state.year && cleanFacet(row.year)!==cleanFacet(state.year) ||
        state.country && cleanFacet(row.country)!==cleanFacet(state.country)) return [];
      const offers=(row.offers||[{price:row.price,used:row.used}]).filter(offer=>
        (!state.condition || offer.used===(state.condition==='used')) &&
        (state.price==='' || state.price==null || offer.price<=Number(state.price)))
        .sort((a,b)=>a.price-b.price || Number(a.used)-Number(b.used));
      return offers.length ? [{...row, price:offers[0].price,used:offers[0].used,offerCount:offers.length}] : [];
    });
  }
  function attachBrowseControls({section,controls,rows,sortSelect,gridButton,listButton,setView,renderCards}) {
    const state=readBrowseState(window.location.href,rows), choices=browseChoices(rows);
    const events=new AbortController(), listen={signal:events.signal};
    const search=textNode('form','xt-essentials-search','');
    search.setAttribute('role','search');search.setAttribute('aria-label','Search Christmas Picks');
    const searchLabel=textNode('label','','Search Christmas Picks');
    const searchInput=document.createElement('input'); searchInput.type='search';
    searchInput.id='xt-picks-search';searchInput.maxLength=100;searchInput.placeholder='Artist or record title';
    searchInput.value=state.q;searchLabel.htmlFor=searchInput.id;searchLabel.appendChild(searchInput);
    const searchButton=textNode('button','','Search');searchButton.type='submit';search.append(searchLabel,searchButton);
    const open=textNode('button','xt-essentials-filter-toggle','Filters');open.type='button';
    open.setAttribute('aria-controls','xt-picks-filters');open.setAttribute('aria-expanded','false');
    const badge=textNode('span','xt-essentials-filter-count','');badge.hidden=true;open.appendChild(badge);
    controls.prepend(open);sortSelect.value=state.sort;
    const panel=textNode('aside','xt-essentials-facets','');panel.id='xt-picks-filters';panel.hidden=true;
    panel.setAttribute('aria-label','Christmas Picks filters');
    const close=textNode('button','xt-essentials-close','×');close.type='button';close.setAttribute('aria-label','Close filters');
    panel.append(close,textNode('h3','','Filters'));
    const fields=textNode('div','xt-essentials-facet-fields','');
    const inputs={};
    for(const [key,[label,any]] of Object.entries(BROWSE_FIELDS)) {
      if(!choices[key].length)continue;
      const group=textNode('div','xt-essentials-filter-row',''),labelNode=textNode('label','',label);
      const select=document.createElement('select');select.id='xt-picks-'+key;labelNode.htmlFor=select.id;
      const initial=textNode('option','',any);initial.value='';select.appendChild(initial);
      for(const value of choices[key]) {
        const option=textNode('option','',key==='condition'?(value==='new'?'New':'Used'):value);
        option.value=value;select.appendChild(option);
      }
      select.value=state[key];select.addEventListener('change',()=>{state[key]=select.value;update();},listen);
      inputs[key]=select;group.append(labelNode,select);fields.appendChild(group);
    }
    const priceGroup=textNode('div','xt-essentials-filter-row',''),priceLabel=textNode('label','','Maximum price (A$)');
    const price=document.createElement('input');price.type='number';price.min='0';price.max='100000';price.step='0.01';
    price.id='xt-picks-price';price.placeholder='Any price';price.value=state.price;priceLabel.htmlFor=price.id;
    price.addEventListener('change',()=>{state.price=price.value && price.validity.valid?String(Number(price.value)):'';price.value=state.price;update();},listen);
    inputs.price=price;priceGroup.append(priceLabel,price);fields.appendChild(priceGroup);panel.appendChild(fields);
    const clear=textNode('button','xt-essentials-clear','Clear filters');clear.type='button';panel.appendChild(clear);
    const scrim=textNode('div','xt-essentials-scrim','');scrim.hidden=true;
    const chips=textNode('div','xt-essentials-chips','');chips.setAttribute('aria-label','Active filters');chips.hidden=true;
    const status=textNode('p','xt-essentials-status','');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const empty=textNode('div','xt-essentials-empty','');empty.hidden=true;
    empty.appendChild(textNode('p','','No Christmas Picks match these filters.'));
    const emptyClear=textNode('button','xt-essentials-clear','Clear filters');emptyClear.type='button';empty.appendChild(emptyClear);
    let previousOverflow=null,debounce;
    const mobile=()=>window.matchMedia?.('(max-width:850px)').matches===true;
    function closePanel(restoreFocus=true) {
      const wasOpen=!panel.hidden;panel.hidden=true;scrim.hidden=true;
      panel.removeAttribute('role');panel.removeAttribute('aria-modal');open.setAttribute('aria-expanded','false');
      if(previousOverflow!==null){document.body.style.overflow=previousOverflow;previousOverflow=null;}
      if(wasOpen&&restoreFocus)open.focus({preventScroll:true});
    }
    function openPanel() {
      panel.hidden=false;open.setAttribute('aria-expanded','true');
      if(mobile()) {
        scrim.hidden=false;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
        if(previousOverflow===null){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';}
        close.focus({preventScroll:true});
      }
    }
    function persist() {
      if(window.location.pathname.replace(/\/$/,'')!==PAGE_PATH)return;
      const url=browseURL(window.location.href,state);
      if(url!==window.location.pathname+window.location.search+window.location.hash)
        window.history.pushState(window.history.state,'',url);
    }
    function sync() {searchInput.value=state.q;sortSelect.value=state.sort;for(const [key,input]of Object.entries(inputs))input.value=state[key];setView(state.view);}
    function update(){renderCards();persist();}
    function clearAll(){for(const key of ['q','genre','format','year','country','condition','price'])state[key]='';sync();update();}
    open.addEventListener('click',()=>panel.hidden?openPanel():closePanel(),listen);
    close.addEventListener('click',()=>closePanel(),listen);scrim.addEventListener('click',()=>closePanel(),listen);
    clear.addEventListener('click',clearAll,listen);emptyClear.addEventListener('click',clearAll,listen);
    search.addEventListener('submit',event=>{event.preventDefault();clearTimeout(debounce);state.q=searchInput.value.trim();update();},listen);
    searchInput.addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>{state.q=searchInput.value.trim();update();},200);},listen);
    sortSelect.addEventListener('change',()=>{state.sort=sortSelect.value;update();},listen);
    gridButton.addEventListener('click',()=>{state.view='grid';setView(state.view);persist();},listen);
    listButton.addEventListener('click',()=>{state.view='list';setView(state.view);persist();},listen);
    section.addEventListener('keydown',event=>{
      if(panel.hidden)return;
      if(event.key==='Escape'){event.preventDefault();closePanel();return;}
      if(event.key!=='Tab'||!mobile())return;
      const focusables=[...panel.querySelectorAll('button,input,select')].filter(node=>!node.disabled&&!node.hidden);
      const first=focusables[0],last=focusables[focusables.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    },listen);
    // Match the browse drawer's touch shortcut without consuming vertical scroll.
    let gesture=null,suppressClick=false;
    open.addEventListener('pointerdown',event=>{if(event.pointerType==='touch'&&mobile())gesture={x:event.clientX,y:event.clientY,id:event.pointerId};},listen);
    open.addEventListener('pointerup',event=>{
      if(!gesture||gesture.id!==event.pointerId)return;
      const dx=event.clientX-gesture.x,dy=Math.abs(event.clientY-gesture.y);gesture=null;
      if(dx>55&&dx>dy*1.6&&dy<35){openPanel();suppressClick=true;setTimeout(()=>{suppressClick=false;},450);}
    },listen);
    open.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();}}, {...listen,capture:true});
    panel.addEventListener('touchstart',event=>{
      if(!mobile()||event.touches.length!==1||event.target.closest('button,input,select,label,a'))return;
      gesture={x:event.touches[0].clientX,y:event.touches[0].clientY};
    },{...listen,passive:true});
    panel.addEventListener('touchend',event=>{
      if(!gesture||!event.changedTouches.length)return;
      const dx=gesture.x-event.changedTouches[0].clientX,dy=Math.abs(gesture.y-event.changedTouches[0].clientY);gesture=null;
      if(dx>55&&dx>dy*1.6&&dy<35)closePanel();
    },{...listen,passive:true});
    // Mobile keyboards resize the visual viewport without changing layout mode.
    // Keep the drawer and focused price field open for those height-only changes.
    let previousMobile=mobile();
    window.addEventListener('resize',()=>{
      const currentMobile=mobile();
      if(currentMobile!==previousMobile){previousMobile=currentMobile;closePanel(false);}
    },listen);
    window.addEventListener('popstate',()=>{
      closePanel(false);if(window.location.pathname.replace(/\/$/,'')!==PAGE_PATH)return;
      Object.assign(state,readBrowseState(window.location.href,rows));sync();renderCards();
    },listen);
    section.xtBrowseCleanup=()=>{clearTimeout(debounce);closePanel(false);events.abort();};
    function renderStatus(count,total) {
      status.textContent=count===total?`${total} Christmas Picks`:`${count} of ${total} Christmas Picks`;
      empty.hidden=count!==0;chips.replaceChildren();
      const active=['q','genre','format','year','country','condition','price'].filter(key=>state[key]!=='');
      for(const key of active) {
        const value=state[key],label=key==='q'?`Search: ${value}`:key==='price'?`Up to A$${value}`:
          `${BROWSE_FIELDS[key][0]}: ${key==='condition'?(value==='new'?'New':'Used'):value}`;
        const chip=textNode('button','',label+' ×');chip.type='button';chip.setAttribute('aria-label','Remove '+label);
        chip.addEventListener('click',()=>{state[key]='';sync();update();open.focus({preventScroll:true});},{once:true});chips.appendChild(chip);
      }
      chips.hidden=!active.length;clear.hidden=!active.length;
      const filterCount=active.filter(key=>key!=='q').length;badge.hidden=!filterCount;badge.textContent=filterCount?String(filterCount):'';
    }
    return {state,search,panel,scrim,chips,status,empty,renderStatus};
  }

  async function transport({ ids = IDS, signal } = {}) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 12000);
    const relay = () => timeout.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL('/graphql', window.location.origin), {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: QUERY, variables: { ids } }), signal: timeout.signal
      });
      if (!response.ok) throw Error('Common Ground item request failed');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', relay);
    }
  }

  // The homepage link is earned at runtime, not assumed by a theme flag: a
  // published Article must return the exact route and the explicit fallback
  // marker. If it is absent or the request fails, retain local Show all.
  async function verifyPage({ signal } = {}) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 5000);
    const relay = () => timeout.abort();
    signal?.addEventListener('abort', relay, { once: true });
    try {
      const response = await fetch(new URL(PAGE_PATH, window.location.origin), {
        method: 'GET', credentials: 'same-origin', cache: 'no-store', signal: timeout.signal
      });
      if (!response.ok || new URL(response.url).origin !== window.location.origin ||
          new URL(response.url).pathname.replace(/\/+$/, '') !== PAGE_PATH ||
          !/text\/html/i.test(response.headers.get('content-type') || '')) return false;
      const html = await response.text();
      const article = new DOMParser().parseFromString(html, 'text/html');
      return Boolean(article.querySelector(`#${PAGE_ROOT_ID} [data-xt-essentials-fallback]`));
    } catch { return false; }
    finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', relay);
    }
  }

  function hatURI() {
    // Drawn as three small vector shapes and two pen lines. Inline in the
    // stylesheet so a hat never adds an image request or blocks the shelf.
    return 'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 58" aria-hidden="true">
        <path d="M11 37C17 22 27 12 45 7c5 5 10 10 18 14-9 1-15 6-18 17Z"
          fill="#bd332c" stroke="#572723" stroke-width="2" stroke-linejoin="round"/>
        <path d="M11 36c13 1 25 2 37-3 5 3 8 7 8 12-15-3-30-2-45 2-3-2-4-7 0-11Z"
          fill="#fff7ec" stroke="#572723" stroke-width="2" stroke-linejoin="round"/>
        <path d="M61 17c4-2 9 0 11 4 2 5-1 10-6 11-5 0-9-3-10-7-1-3 1-6 5-8Z"
          fill="#fff7ec" stroke="#572723" stroke-width="2"/>
        <path d="M22 29c6-7 13-12 20-15M16 42c12-2 24-2 33-3"
          fill="none" stroke="#e97967" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`);
  }
  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #article.homepage .block.collection.${HIDDEN_NATIVE}{display:none!important}
      #article.homepage .xt-essentials-loading{box-sizing:border-box;max-width:1200px;
        min-height:72px;margin:0 auto 48px;padding:16px 20px;color:#625c64;
        font:700 13px/1.4 Arial,sans-serif;letter-spacing:.06em}
      #${PAGE_ROOT_ID} .${HIDDEN_FALLBACK}{display:none!important}
      .xt-essentials{max-width:1200px;margin:0 auto 48px;padding:0 16px;color:#211c28}
      .xt-essentials.xt-essentials-page{margin-top:32px}
      .xt-essentials *{box-sizing:border-box}
      .xt-essentials [hidden]{display:none!important}
      .xt-essentials-head{display:flex;align-items:end;justify-content:space-between;gap:20px;
        border-top:1px solid #d9d5dc;padding-top:24px;margin-bottom:20px}
      .xt-essentials h2{margin:0;font:600 clamp(28px,3.2vw,44px)/1.1 Georgia,serif}
      .xt-essentials:not(.xt-essentials-page) .xt-essentials-head{
        align-items:center;gap:14px;border-top:0;padding-top:0;margin-bottom:14px}
      .xt-essentials:not(.xt-essentials-page) h2{
        font:700 16.8px/1.3 "Inter Google Font",Inter,Arial,sans-serif;
        letter-spacing:.055em;text-transform:uppercase;color:#6f6f6f}
      .xt-essentials-heading-link{color:inherit;text-decoration:none}
      .xt-essentials-heading-link:hover,.xt-essentials-heading-link:focus-visible{
        text-decoration:underline;text-underline-offset:3px}
      .xt-essentials-toggle{display:inline-flex;align-items:center;justify-content:center;
        border:1px solid #29213d;border-radius:99px;padding:10px 16px;text-decoration:none;
        background:white;color:#29213d;font:600 14px/1.2 Arial,sans-serif;cursor:pointer;min-height:44px}
      .xt-essentials-toggle:hover,.xt-essentials-toggle:focus-visible{background:#29213d;color:white}
      .xt-essentials:not(.xt-essentials-page) .xt-essentials-toggle{
        flex:none;min-height:34px;padding:7px 13px;border:0;background:#e6e4e3;color:#343038;
        font:600 12px/1.2 "Inter Google Font",Inter,Arial,sans-serif}
      .xt-essentials-controls{display:flex;align-items:end;justify-content:space-between;flex-wrap:wrap;
        gap:12px 20px;margin:0 0 18px}
      .xt-essentials-sort-label{display:block;font:600 13px/1.2 Arial,sans-serif;margin-bottom:5px}
      .xt-essentials-sort{min-width:195px;min-height:44px;border:1px solid #aaa3b1;border-radius:7px;
        background:#fff;color:#211c28;padding:8px;font:14px/1.2 Arial,sans-serif}
      .xt-essentials-view{display:flex;gap:6px}
      .xt-essentials-view button{min-height:44px;min-width:62px;border:1px solid #aaa3b1;
        border-radius:7px;background:#fff;color:#29213d;font:600 14px/1.2 Arial,sans-serif;cursor:pointer}
      .xt-essentials-view button[aria-pressed="true"]{background:#29213d;color:white;border-color:#29213d}
      .xt-essentials-list{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:24px 16px;
        list-style:none;margin:0;padding:0}
      .xt-essentials-card{min-width:0}
      .xt-essentials-link{display:block;color:inherit;text-decoration:none}
      .xt-essentials-link:hover .xt-essentials-title{text-decoration:underline}
      .xt-essentials-art{display:block;position:relative;aspect-ratio:1;background:#eee;border-radius:10px;overflow:visible}
      .xt-essentials-art img{width:100%;height:100%;object-fit:cover;display:block;border-radius:10px}
      #article.homepage .xt-essentials-card .xt-essentials-art,
      #${PAGE_ROOT_ID} .xt-essentials-card .xt-essentials-art{overflow:visible!important}
      #article.homepage .xt-essentials-card.xt-essentials-hat .xt-essentials-art::after,
      #${PAGE_ROOT_ID} .xt-essentials-card.xt-essentials-hat .xt-essentials-art::after{content:""!important;
        display:block!important;position:absolute;
        z-index:1;right:-3%;top:-10%;width:clamp(42px,34%,62px);aspect-ratio:76/58;
        pointer-events:none;background:url("${hatURI()}") center/contain no-repeat;
        filter:drop-shadow(0 1px 1px #0003)}
      .xt-essentials-price,.xt-essentials-artist,.xt-essentials-title,.xt-essentials-condition{display:block}
      .xt-essentials-price{font:700 16px/1.25 Arial,sans-serif;margin-top:9px}
      .xt-essentials-artist,.xt-essentials-title{font:14px/1.35 Arial,sans-serif;margin-top:5px}
      .xt-essentials-artist{font-weight:700}
      .xt-essentials-title{margin-top:2px;color:#504957}
      .xt-essentials-condition{font:12px/1.3 Arial,sans-serif;color:#645c69;margin-top:4px}
      .xt-essentials-list.xt-essentials-list-view{grid-template-columns:1fr;gap:0}
      .xt-essentials-list-view .xt-essentials-card{border-top:1px solid #e4e0e5;padding:10px 0}
      .xt-essentials-list-view .xt-essentials-link{display:grid;grid-template-columns:76px minmax(0,1fr) auto;
        grid-template-rows:auto auto auto;column-gap:15px;align-items:center}
      .xt-essentials-list-view .xt-essentials-art{grid-column:1;grid-row:1/span 3}
      .xt-essentials-list-view .xt-essentials-artist{grid-column:2;grid-row:1;margin:0}
      .xt-essentials-list-view .xt-essentials-title{grid-column:2;grid-row:2;margin:0}
      .xt-essentials-list-view .xt-essentials-condition{grid-column:2;grid-row:3;margin:0}
      .xt-essentials-list-view .xt-essentials-price{grid-column:3;grid-row:1/span 3;margin:0;white-space:nowrap}
      .xt-essentials-list-view .xt-essentials-hat .xt-essentials-art::after{width:34px}
      #xt-essentials-page-root .xt-essentials-page{width:100%;min-width:0;overflow:visible}
      #xt-essentials-page-root .xt-essentials-page button,
      #xt-essentials-page-root .xt-essentials-page input,
      #xt-essentials-page-root .xt-essentials-page select{font-family:"Inter Google Font",Inter,Arial,sans-serif}
      #xt-essentials-page-root .xt-essentials-search{display:flex;align-items:end;gap:10px;margin:0 0 20px}
      #xt-essentials-page-root .xt-essentials-search label{flex:1;min-width:0;font:600 14px/1.4 "Inter Google Font",Inter,Arial,sans-serif}
      #xt-essentials-page-root .xt-essentials-search input{display:block;width:100%;min-width:0;min-height:48px;margin-top:5px;border:1px solid #bdb7c4;border-radius:9px;padding:10px 14px;background:#fff;color:#29213d;font-size:14px}
      #xt-essentials-page-root .xt-essentials-search button,
      #xt-essentials-page-root .xt-essentials-filter-toggle{min-height:44px;border:1px solid #29213d;border-radius:8px;background:#29213d;color:#fff;padding:9px 16px;font-size:14px;font-weight:600;cursor:pointer}
      #xt-essentials-page-root .xt-essentials-search button{min-height:48px}
      #xt-essentials-page-root .xt-essentials-controls{justify-content:flex-start;align-items:center}
      #xt-essentials-page-root .xt-essentials-controls>div:not(.xt-essentials-view){display:flex;align-items:center;gap:6px}
      #xt-essentials-page-root .xt-essentials-sort-label{margin:0!important}
      #xt-essentials-page-root .xt-essentials-sort{min-width:0;max-width:100%;width:190px}
      #xt-essentials-page-root .xt-essentials-view{margin-left:auto}
      #xt-essentials-page-root .xt-essentials-filter-toggle{touch-action:pan-y;user-select:none}
      #xt-essentials-page-root .xt-essentials-filter-count{display:inline-block;min-width:20px;margin-left:6px;border-radius:12px;background:#fff;color:#29213d;font-size:12px;line-height:20px;text-align:center}
      #xt-essentials-page-root .xt-essentials-facets{border:1px solid #d8d3dd;border-radius:12px;background:#faf9f7;padding:18px;margin:0 0 22px}
      #xt-essentials-page-root .xt-essentials-facets h3{font:600 20px/1.3 "Inter Google Font",Inter,Arial,sans-serif;margin:0 0 12px}
      #xt-essentials-page-root .xt-essentials-facet-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 16px}
      #xt-essentials-page-root .xt-essentials-filter-row{border-top:1px solid #d8d3dd;padding:16px 0}
      #xt-essentials-page-root .xt-essentials-filter-row label{display:block;font:600 13px/1.4 "Inter Google Font",Inter,Arial,sans-serif;margin:0 0 8px}
      #xt-essentials-page-root .xt-essentials-filter-row input,
      #xt-essentials-page-root .xt-essentials-filter-row select{display:block;width:100%;min-height:44px;border:1px solid #bdb7c4;border-radius:8px;padding:7px;background:white;color:#29213d;font-size:14px}
      #xt-essentials-page-root .xt-essentials-clear{min-height:44px;border:1px solid #29213d;border-radius:8px;background:white;color:#29213d;padding:9px 14px;font-size:14px;font-weight:600;cursor:pointer}
      #xt-essentials-page-root .xt-essentials-close{display:none}
      #xt-essentials-page-root .xt-essentials-scrim{position:fixed;inset:0;z-index:1000001;background:#20192d99}
      #xt-essentials-page-root .xt-essentials-chips{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
      #xt-essentials-page-root .xt-essentials-chips button{min-height:44px;border:1px solid #d8d3dd;border-radius:22px;background:#fff;color:#29213d;padding:5px 11px;font-size:13px;cursor:pointer}
      #xt-essentials-page-root .xt-essentials-status{margin:0 0 18px;color:#57515d;font:400 13px/1.5 "Inter Google Font",Inter,Arial,sans-serif}
      #xt-essentials-page-root .xt-essentials-empty{padding:18px 0;font:400 15px/1.5 "Inter Google Font",Inter,Arial,sans-serif}
      #xt-essentials-page-root .xt-essentials-page :is(button,input,select,a):focus-visible{outline:3px solid #754baf;outline-offset:3px}
      @media(max-width:850px){
        #xt-essentials-page-root .xt-essentials-search input,
        #xt-essentials-page-root .xt-essentials-filter-row input,
        #xt-essentials-page-root .xt-essentials-filter-row select{font-size:16px}
        #xt-essentials-page-root .xt-essentials-facets{position:fixed;z-index:1000002;inset:0 auto 0 0;width:min(340px,88vw);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;margin:0;border:0;border-radius:0;padding:20px}
        #xt-essentials-page-root .xt-essentials-facet-fields{display:block}
        #xt-essentials-page-root .xt-essentials-close{display:block;float:right;min-height:44px;min-width:44px;border:0;background:transparent;color:#29213d;font-size:25px;cursor:pointer}
      }
      @media(max-width:590px){
        #xt-essentials-page-root .xt-essentials-controls{gap:10px 8px}
        #xt-essentials-page-root .xt-essentials-controls>div:not(.xt-essentials-view){flex:1;min-width:0}
        #xt-essentials-page-root .xt-essentials-sort{width:100%;min-width:0}
        #xt-essentials-page-root .xt-essentials-sort-label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
        #xt-essentials-page-root .xt-essentials-view{flex:none}
        #xt-essentials-page-root .xt-essentials-view button{min-width:44px;padding:7px 8px;font-size:13px}
        #xt-essentials-page-root .xt-essentials-filter-toggle{padding:9px 12px}
      }

      @media(max-width:1279px){.xt-essentials-list{grid-template-columns:repeat(5,minmax(0,1fr))}}
      @media(max-width:1099px){.xt-essentials-list{grid-template-columns:repeat(4,minmax(0,1fr))}}
      @media(max-width:760px){.xt-essentials-list{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:620px){.xt-essentials{padding:0 16px 0 20px;overflow:hidden}
        .xt-essentials-head{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;
          padding-right:20px;align-items:start}
        .xt-essentials h2{font-size:clamp(27px,7vw,32px)}
        .xt-essentials-toggle{justify-self:start}
        .xt-essentials:not(.xt-essentials-page) .xt-essentials-head{
          display:flex;align-items:center;padding-right:20px}
        #article.homepage .xt-essentials:not(.xt-essentials-page) h2{
          font-size:15.5px;line-height:1.3}
        .xt-essentials:not(.xt-essentials-page) .xt-essentials-toggle{min-height:44px}
        .xt-essentials-list{display:grid;grid-auto-flow:column;grid-template-columns:none;
          grid-auto-columns:minmax(150px,62vw);gap:14px;overflow-x:auto;overscroll-behavior-inline:contain;
          scroll-snap-type:x proximity;padding:0 20px 16px 0;-webkit-overflow-scrolling:touch}
        .xt-essentials-card{scroll-snap-align:start}
        .xt-essentials-list.xt-essentials-list-view{grid-auto-flow:row;grid-template-columns:1fr;
          grid-auto-columns:auto;overflow:visible;scroll-snap-type:none;padding:0 20px 0 0}
        .xt-essentials-list-view .xt-essentials-card{scroll-snap-align:none}
        .xt-essentials-list-view .xt-essentials-link{grid-template-columns:64px minmax(0,1fr);
          grid-template-rows:auto auto auto auto;column-gap:12px}
        .xt-essentials-list-view .xt-essentials-art{grid-row:1/span 4}
        .xt-essentials-list-view .xt-essentials-price{grid-column:2;grid-row:3;margin-top:4px}
        .xt-essentials-list-view .xt-essentials-condition{grid-column:2;grid-row:4}
      }`;
    (document.head || document.documentElement).appendChild(style);
  }
  function textNode(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = value;
    return node;
  }
  function buildShelf(rows, { fullPage = false, pageReady = false } = {}) {
    const section = document.createElement('section');
    section.className = 'xt-essentials' + (fullPage ? ' xt-essentials-page' : '');
    section.setAttribute('aria-labelledby', 'xt-essentials-title');
    const head = document.createElement('div');
    head.className = 'xt-essentials-head';
    const heading = textNode('h2', '', fullPage ? 'Browse the picks' : 'Christmas picks');
    heading.id = 'xt-essentials-title';
    if (!fullPage && pageReady) {
      heading.textContent = '';
      const headingLink = textNode('a', 'xt-essentials-heading-link', 'Christmas picks');
      headingLink.href = PAGE_PATH;
      heading.appendChild(headingLink);
    }
    head.appendChild(heading);
    const controls = document.createElement('div');
    controls.className = 'xt-essentials-controls';
    const sortGroup = document.createElement('div');
    const sortLabel = textNode('label', 'xt-essentials-sort-label', 'Sort');
    sortLabel.setAttribute('for', 'xt-essentials-sort');
    const sortSelect = document.createElement('select');
    sortSelect.id = 'xt-essentials-sort';
    sortSelect.className = 'xt-essentials-sort';
    for (const [value, text] of [
      ['curator', 'Curator order'], ['artist-az', 'Artist A–Z'], ['artist-za', 'Artist Z–A'],
      ['title-az', 'Title A–Z'], ['title-za', 'Title Z–A'],
      ['price-low', 'Price: low to high'], ['price-high', 'Price: high to low']
    ]) {
      const option = textNode('option', '', text);
      option.value = value;
      sortSelect.appendChild(option);
    }
    sortSelect.value = 'curator';
    sortGroup.appendChild(sortLabel);
    sortGroup.appendChild(sortSelect);
    controls.appendChild(sortGroup);
    const viewGroup = document.createElement('div');
    viewGroup.className = 'xt-essentials-view';
    viewGroup.setAttribute('role', 'group');
    viewGroup.setAttribute('aria-label', 'Christmas picks view');
    const gridButton = textNode('button', '', 'Grid');
    const listButton = textNode('button', '', 'List');
    for (const button of [gridButton, listButton]) {
      button.type = 'button';
      button.setAttribute('aria-controls', 'xt-essentials-list');
      viewGroup.appendChild(button);
    }
    controls.appendChild(viewGroup);
    const list = document.createElement('ul');
    list.id = 'xt-essentials-list';
    list.className = 'xt-essentials-list';
    const entries = [];
    let sortKey = 'curator', expanded = fullPage, browser = null;
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'xt-essentials-toggle';
    toggle.setAttribute('aria-controls', 'xt-essentials-list');
    toggle.setAttribute('aria-expanded', 'false');
    let allLink = null;
    if (!fullPage && pageReady) {
      allLink = textNode('a', 'xt-essentials-toggle', 'See more');
      allLink.href = PAGE_PATH;
      head.appendChild(allLink);
    } else if (!fullPage) head.appendChild(toggle);
    function renderCards() {
      if (!fullPage && entries.length <= INITIAL_VISIBLE) expanded = false;
      const cardsById = new Map(entries.map(entry => [entry.row.id, entry.card]));
      const available = entries.map(entry => entry.row);
      const selected = browser ? filterRows(available, browser.state) : available;
      if (browser) entries.forEach(entry => { entry.card.hidden = true; });
      sortRows(selected, browser ? browser.state.sort : sortKey).forEach((row, index) => {
        const card = cardsById.get(row.id);
        card.hidden = !expanded && index >= INITIAL_VISIBLE;
        if (browser) {
          card.querySelector('.xt-essentials-price').textContent = `${row.offerCount > 1 ? 'From ' : ''}A$${row.price.toFixed(2)}`;
          const condition = card.querySelector('.xt-essentials-condition');
          if (condition) { condition.textContent = row.used ? 'Used' : 'New'; condition.hidden = false; }
        }
        list.appendChild(card); // move existing cards into the full sorted order
      });
      if (browser) browser.renderStatus(selected.length, available.length);
      if (!fullPage && !pageReady) {
        toggle.hidden = entries.length <= INITIAL_VISIBLE;
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = expanded ? 'Show less' : 'See more';
      }
    }
    function setView(view) {
      list.className = 'xt-essentials-list' + (view === 'list' ? ' xt-essentials-list-view' : '');
      gridButton.setAttribute('aria-pressed', String(view === 'grid'));
      listButton.setAttribute('aria-pressed', String(view === 'list'));
    }
    if (fullPage) browser = attachBrowseControls({section, controls, rows, sortSelect,
      gridButton, listButton, setView, renderCards});
    else {
      sortSelect.addEventListener('change', () => { sortKey = sortSelect.value; renderCards(); });
      gridButton.addEventListener('click', () => setView('grid'));
      listButton.addEventListener('click', () => setView('list'));
    }
    toggle.addEventListener('click', () => { expanded = !expanded; renderCards(); });
    setView(browser?.state.view || 'grid');
    rows.forEach(row => {
      const card = document.createElement('li');
      card.className = 'xt-essentials-card xt-essentials-hat';
      const link = document.createElement('a');
      link.className = 'xt-essentials-link';
      link.href = row.path;
      const art = document.createElement('span');
      art.className = 'xt-essentials-art';
      const img = document.createElement('img');
      img.src = row.image; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      art.appendChild(img);
      link.appendChild(art);
      link.appendChild(textNode('span', 'xt-essentials-price',
        `${row.offerCount > 1 ? 'From ' : ''}A$${row.price.toFixed(2)}`));
      link.appendChild(textNode('span', 'xt-essentials-artist', row.artist));
      link.appendChild(textNode('span', 'xt-essentials-title', row.title));
      if (fullPage || row.used) link.appendChild(textNode('span', 'xt-essentials-condition', row.used ? 'Used' : 'New'));
      card.appendChild(link);
      entries.push({ row, card });
      img.addEventListener('error', () => {
        // No browser-broken cover tile: pull it out of this presentation only.
        const index = entries.findIndex(entry => entry.card === card);
        if (index < 0) return;
        const focusWasInside = card.contains?.(document.activeElement);
        entries.splice(index, 1);
        card.remove();
        renderCards();
        if (focusWasInside) {
          const target = fullPage ? sortSelect : (allLink || (toggle.hidden ? heading : toggle));
          if (target === heading) heading.setAttribute('tabindex', '-1');
          target.focus();
        }
        if (entries.length < MIN_VALID) section.dispatchEvent(new Event('xt-essentials-too-few'));
      }, { once: true });
    });
    section.appendChild(head);
    if (fullPage) { section.appendChild(browser.search); section.appendChild(controls); section.appendChild(browser.panel); section.appendChild(browser.scrim); section.appendChild(browser.chips); section.appendChild(browser.status); section.appendChild(browser.empty); }
    section.appendChild(list);
    renderCards();
    return section;
  }

  let active = null, scheduled = false, observer = null;
  function onHome() {
    return window.location.pathname.replace(/\/+$/, '') === '' &&
      Boolean(document.querySelector('#article.homepage'));
  }
  function findNative() {
    if (!onHome()) return null;
    return [...document.querySelectorAll('#article.homepage .block.collection')].find(block => {
      const href = block.querySelector('.header a.title[href]')?.getAttribute('href');
      try {
        const url = new URL(href, window.location.href);
        return url.origin === window.location.origin && url.pathname === NATIVE_2026_PATH;
      } catch { return false; }
    }) || null;
  }
  function findPageRoot() {
    if (window.location.pathname.replace(/\/+$/, '') !== PAGE_PATH) return null;
    const root = document.getElementById(PAGE_ROOT_ID);
    return root?.querySelector('[data-xt-essentials-fallback]') ? root : null;
  }
  function findContext() {
    const native = findNative();
    if (native) return { kind: 'home', node: native };
    const root = findPageRoot();
    return root ? { kind: 'page', node: root } : null;
  }
  function cleanup() {
    if (!active) return;
    active.controller.abort();
    active.loading?.remove();
    if (active.kind === 'home') active.node.classList.remove(HIDDEN_NATIVE, NATIVE_FALLBACK);
    else active.fallback?.classList.remove(HIDDEN_FALLBACK);
    active.shelf?.xtBrowseCleanup?.();
    active.shelf?.remove();
    active = null;
  }
  function revealFallback(state) {
    state.status = 'fallback';
    state.loading?.remove();
    if (state.kind === 'home') {
      state.node.classList.remove(HIDDEN_NATIVE);
      state.node.classList.add(NATIVE_FALLBACK);
    }
    else if (state.fallback) {
      state.fallback.textContent = FAILURE_TEXT;
      state.fallback.classList.remove(HIDDEN_FALLBACK);
    }
    state.shelf?.xtBrowseCleanup?.();
    state.shelf?.remove();
  }
  async function mount(context) {
    const { kind, node } = context;
    const fallback = kind === 'page' ? node.querySelector('[data-xt-essentials-fallback]') : null;
    const state = { kind, node, shelf: null, loading: null, fallback, status: 'loading',
      controller: new AbortController() };
    active = state;
    if (kind === 'home') {
      node.classList.remove(NATIVE_FALLBACK);
      const loading = textNode('div', 'xt-essentials-loading',
        'CHRISTMAS PICKS · CHECKING RECORDS');
      node.parentNode.insertBefore(loading, node);
      state.loading = loading;
      node.classList.add(HIDDEN_NATIVE);
    }
    if (fallback) {
      fallback.textContent = LOADING_TEXT;
      fallback.classList.remove(HIDDEN_FALLBACK);
    }
    try {
      const [body, pageReady] = await Promise.all([
        transport({ signal: state.controller.signal }),
        kind === 'home' ? verifyPage({ signal: state.controller.signal }) : Promise.resolve(false)
      ]);
      const rows = selectRows(body);
      const current = findContext();
      if (active !== state || current?.kind !== kind || current.node !== node) return;
      if (rows.length < MIN_VALID) { revealFallback(state); return; }
      if (kind === 'page' && !fallback) { revealFallback(state); return; }
      const shelf = buildShelf(rows, { fullPage: kind === 'page', pageReady });
      shelf.addEventListener('xt-essentials-too-few', () => {
        if (active !== state) return;
        revealFallback(state);
      });
      if (kind === 'home') node.parentNode.insertBefore(shelf, node);
      else node.insertBefore(shelf, fallback);
      state.shelf = shelf;
      if (kind === 'home') state.loading?.remove();
      else fallback.classList.add(HIDDEN_FALLBACK);
      state.status = 'ready';
      state.count = rows.length;
    } catch {
      if (active === state) revealFallback(state);
    }
  }
  function reconcile() {
    scheduled = false;
    const context = findContext();
    if (!context) { cleanup(); return; }
    if (active?.node === context.node && active?.kind === context.kind) {
      if (active.status !== 'ready' || active.shelf?.isConnected) return;
    }
    cleanup();
    mount(context);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(reconcile);
  }
  function start() {
    // Fail open if another version was already loaded on this page. Never
    // compete with a second loader to replace the same native block.
    if (window.CrosstalkEssentials) return;
    installStyle();
    observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
    window.addEventListener('pageshow', schedule);
    schedule();
    window.CrosstalkEssentials = Object.freeze({ version: VERSION, status: () => ({
      state: active?.status || 'inactive', route: active?.kind || 'none', count: active?.count || 0,
      nativeVisible: !active || active.kind !== 'home' ||
        !active.node.classList.contains(HIDDEN_NATIVE),
      fallbackVisible: !active || active.kind !== 'page' ||
        !active.fallback?.classList.contains(HIDDEN_FALLBACK)
    }) });
  }
  return { VERSION, IDS, QUERY, normalize, selectRows, sortRows, filterRows, readBrowseState, browseURL, safeProductPath,
    safeImageURL, buildShelf, findNative, findPageRoot, verifyPage, start, transport };
});

