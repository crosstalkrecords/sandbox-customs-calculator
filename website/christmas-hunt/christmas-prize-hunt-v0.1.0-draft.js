/* Crosstalk Christmas prize hunt — isolated duplicate-theme candidate.
 * No coupon values, inventory access, checkout hooks or global CSS live here.
 * OFF by default. Prize availability/redemption is supplied by the adapter.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) api.install(root, root.CrosstalkChristmasHuntConfig || {});
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const VERSION = '0.1.0-draft';
  const CAMPAIGN = 'crosstalk-christmas-2026';
  const CONTROLLER = '__xtChristmasHunt';
  const OWNER = 'data-xt-hunt-owned';
  const STATES = new Set(['available', 'redeemed', 'unknown', 'disabled', 'expired']);
  const MAIN = [
    {id:'main-used', route:'/used-vinyl', kind:'sticker', amount:5, clueIndex:1, label:'A corner of a peeling sticker', action:'Peel the sticker', interaction:'peel-sticker'},
    {id:'main-home', route:'/', kind:'sleeve', amount:10, clueIndex:2, label:'A record peeking out of its sleeve', action:'Pull out the record', interaction:'pull-record'},
    {id:'main-about', route:'/about', kind:'heart', amount:10, clueIndex:3, label:'A little paper heart', action:'Open the heart', interaction:'open-heart'},
    {id:'main-turntables', route:'/audio-technica-turntables', kind:'adaptor', amount:25, clueIndex:4, label:'A loose 45 adapter', action:'Give it a turn', interaction:'turn-adapter'},
    {id:'main-customs', route:'/crosstalk-customs', kind:'stamp', amount:3, label:'A small test pressing stamp', action:'Inspect the test pressing', interaction:'inspect-test-pressing'}
  ];
  const GIFTS = [
    ['home','/'], ['new','/newsealed-vinyl'], ['used','/used-vinyl'],
    ['japanese','/collection/22/japanese-pressings'], ['christmas','/essential-vinyl'],
    ['customs','/crosstalk-customs'], ['vouchers','/gift-cards'], ['merch','/merch'],
    ['shipping','/shipping'], ['contact','/contact-us']
  ].map(([name, route]) => ({id:'gift-'+name, route, kind:'gift', amount:2, label:'A small wrapped present', interaction:'open-gift'}));
  const FOOTER = {id:'footer-runout', route:null, kind:'record', amount:50, label:'A little record in the footer', interaction:'read-b-side-runout'};
  const PRIZES = Object.freeze([...MAIN, FOOTER, ...GIFTS].map(value => Object.freeze(value)));
  const BY_ID = new Map(PRIZES.map(prize => [prize.id, prize]));
  const WIDGET_CSS = `
    :host{all:initial;display:inline-block;max-width:100%;color:#20201f;font-family:Inter,system-ui,sans-serif;color-scheme:light}
    *{box-sizing:border-box}button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .object{position:relative;display:inline-grid;place-items:center;min-width:48px;min-height:48px;padding:7px;border:0;background:transparent;color:inherit;isolation:isolate}
    .object:focus-visible{outline:3px solid #126b66;outline-offset:4px;border-radius:12px}.object:hover .art{transform:rotate(-7deg) translateY(-2px)}
    .art{position:relative;display:block;transition:transform .18s ease;pointer-events:none}.status{display:block;font-size:10px;line-height:1.2;letter-spacing:.06em;text-transform:uppercase;color:#5c5c56;text-align:center;max-width:100px}
    .object[data-state=redeemed] .art{filter:saturate(.3);opacity:.75}.test{position:absolute;right:0;top:0;font-size:8px;letter-spacing:.04em;background:#f8edc5;border-radius:3px;padding:2px;color:#5a4623}
    .gift{width:29px;height:27px;background:#b73343;border:1px solid #8b2232;border-radius:2px;transform:rotate(7deg);box-shadow:2px 3px 0 #00000012}
    .gift:before{content:'';position:absolute;left:11px;top:-3px;bottom:0;width:6px;background:#f0d38c}.gift:after{content:'';position:absolute;left:-3px;right:-3px;top:-4px;height:7px;border-radius:2px;background:linear-gradient(90deg,#c84452 0 41%,#f0d38c 41% 60%,#c84452 60%);border:1px solid #8b2232}
    .bow{position:absolute;left:7px;top:-13px;width:15px;height:10px;border:3px solid #d7b35d;border-radius:65% 10% 65% 10%;transform:rotate(45deg)}
    .sticker{width:62px;height:49px;border:1px solid #c4b176;background:#f3dc99;color:#242420;transform:rotate(-8deg);border-radius:2px 2px 13px 2px;box-shadow:2px 3px 0 #00000012;font-size:13px;font-weight:850;line-height:18px;letter-spacing:.08em;padding:8px 7px}
    .sticker:after{content:'';position:absolute;right:0;bottom:0;border-bottom:14px solid #eee7d8;border-left:14px solid #b7a16e}.sticker small{display:block;font-size:6px;letter-spacing:.12em;font-weight:600}
    .sleeve{width:48px;height:48px;background:#e9d7bb;border:1px solid #b7a58d;transform:rotate(5deg);box-shadow:2px 3px 0 #00000012}.sleeve:before{content:'';position:absolute;width:45px;height:45px;left:15px;top:1px;border-radius:50%;background:radial-gradient(circle,#f5eee4 0 2px,#b63847 3px 10px,#222 11px 17px,#41403d 18px 19px,#222 20px);z-index:-1}.sleeve:after{content:'CROSSTALK';position:absolute;inset:18px 0 auto;font-size:6px;letter-spacing:.1em;text-align:center}
    .heart{width:29px;height:29px;margin:7px;background:#b83747;transform:rotate(-45deg);border-radius:3px;box-shadow:2px 3px 0 #00000010}.heart:before,.heart:after{content:'';position:absolute;width:29px;height:29px;background:inherit;border-radius:50%}.heart:before{top:-14px;left:0}.heart:after{left:14px;top:0}
    .adaptor{width:52px;height:52px;border:9px solid #d7a354;border-radius:50%;background:radial-gradient(circle,#f8f4eb 0 5px,#d7a354 6px 10px,transparent 11px);transform:rotate(-10deg);box-shadow:1px 2px 0 #00000016}.adaptor:before,.adaptor:after{content:'';position:absolute;inset:9px -2px;background:#d7a354;transform:rotate(30deg)}.adaptor:after{transform:rotate(-30deg)}
    .record{width:54px;height:54px;border-radius:50%;background:radial-gradient(circle,#eee7d7 0 2px,#b43a49 3px 13px,#171716 14px 19px,#363632 20px 21px,#171716 22px 25px,#343430 26px);transform:rotate(-10deg);box-shadow:2px 3px 0 #00000014}.record:after{content:'A';position:absolute;inset:18px 0 auto;font-size:10px;font-weight:bold;color:#fff;text-align:center}
    .stamp{width:58px;height:48px;border:2px double #756e4d;border-radius:2px;display:grid;place-items:center;transform:rotate(-12deg);color:#756e4d;background:#f5efda;font-size:8px;font-weight:800;letter-spacing:.11em;text-align:center;line-height:1.4;box-shadow:2px 2px 0 #0001}.stamp:after{content:'TEST / PRESSING';padding:5px}
    @media(prefers-reduced-motion:reduce){.art{transition:none}.object:hover .art{transform:none}}
    @media print{:host{display:none!important}}
  `;
  const DIALOG_CSS = `
    :host{all:initial;font-family:Inter,system-ui,sans-serif;color:#232522;color-scheme:light}
    *{box-sizing:border-box}button{font:inherit;cursor:pointer}button:focus-visible{outline:3px solid #13776e;outline-offset:4px}
    dialog{padding:0;border:1px solid #cbc3b4;border-radius:22px;width:min(450px,calc(100vw - 32px));max-height:calc(100dvh - 36px);margin:auto;background:#faf5e9;color:inherit;box-shadow:0 24px 80px #0005;overflow:auto;overscroll-behavior:contain;font:15px/1.5 Inter,system-ui,sans-serif}
    dialog::backdrop{background:#16251e99;backdrop-filter:blur(3px)}dialog[data-fallback]{position:fixed;inset:0;z-index:2147482000}dialog:not([open]){display:none}
    .sheet{padding:32px 28px 28px;position:relative}.close{position:absolute;right:13px;top:12px;width:36px;height:36px;border:0;border-radius:50%;background:#e9e2d3;font-size:23px;line-height:1;color:#484b44}
    .eyebrow{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#62665d;margin:0 32px 12px 0}.eyebrow .preview{display:inline-block;padding:3px 6px;background:#f1dfac;color:#5c4c27;border-radius:4px;margin-bottom:6px;letter-spacing:.07em}
    h2{font-size:27px;font-weight:760;letter-spacing:-.035em;line-height:1.15;margin:8px 0 12px}p{margin:10px 0}.muted{font-size:12px;color:#676a60}.action{display:inline-flex;align-items:center;justify-content:center;min-height:46px;border:1px solid #1c6058;border-radius:9px;background:#1c6058;color:#fff;padding:10px 18px;font-weight:650;margin-top:12px}.action.secondary{background:transparent;color:#31554e;border-color:#8b9c91}.action[disabled]{opacity:.55;cursor:default}
    .illustration{display:grid;place-items:center;min-height:142px;margin:7px 0 18px}.intro-art{transform:scale(2);position:relative;pointer-events:none}.money{display:block;font-size:54px;font-weight:800;line-height:1;letter-spacing:-.06em;margin:18px 0 10px;color:#a92c40}.codebox{border:1px dashed #aeaa98;background:#fffdf8;border-radius:10px;padding:14px;margin:18px 0 8px;display:flex;align-items:center;justify-content:space-between;gap:12px}.coupon{font:700 19px/1.2 ui-monospace,monospace;letter-spacing:.04em;overflow-wrap:anywhere;user-select:all}.copy{padding:9px 12px;border:1px solid #b9b9a9;border-radius:7px;background:#e9eee3;color:#254e44;font-size:12px;flex:none}.terms{font-size:12px;white-space:pre-wrap;color:#565c51}.clue{border-top:1px solid #d8d0bd;margin-top:24px;padding-top:17px}.clue small{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#727263}.word{display:block;font-weight:850;font-size:24px;letter-spacing:.12em;color:#284b42;margin-top:4px}.live{min-height:1.5em;font-size:12px;color:#53674f}.pending{display:inline-block;width:18px;height:18px;border:2px solid #c5caba;border-top-color:#1c6058;border-radius:50%;vertical-align:middle;animation:spin .8s linear infinite;margin-right:7px}
    .disc{position:relative;width:232px;height:232px;max-width:100%;border-radius:50%;margin:20px auto;background:repeating-radial-gradient(circle,#171816 0 4px,#31342d 5px,#171816 6px 10px);box-shadow:0 9px 20px #18211125;transform:rotate(-9deg);transition:transform .5s ease}.disc[data-side=B]{transform:rotate(12deg)}.disc-label{position:absolute;inset:36%;border-radius:50%;display:grid;place-items:center;background:#b13648;color:#fff;font-size:24px;font-weight:800;pointer-events:none;z-index:2}.disc-label:after{content:'';width:5px;height:5px;background:#f8f4ea;position:absolute;left:calc(50% - 2.5px);top:calc(50% - 2.5px);border-radius:50%}.disc-label span{transform:translateY(-13px);font-size:16px}.runout{position:absolute;inset:26%;border:0;border-radius:50%;background:#20221d;color:#a6ac9a;padding:0;font-size:7px;letter-spacing:.13em}.runout span{position:absolute;bottom:10px;left:0;right:0;transform:rotate(10deg)}.runout:not([disabled]):hover{background:#3a4032}.runout:focus-visible{outline:2px solid #efdaa0;outline-offset:2px}.runout[disabled]{cursor:default}.footer-hint{text-align:center;font-size:12px;color:#62685d}.puzzle-actions{text-align:center}
    .sticker-art{width:78px;height:62px;background:#f0d999;border:1px solid #bfa66d;border-radius:3px 3px 20px 3px;display:grid;place-items:center;font:bold 16px/1.1 Inter,system-ui,sans-serif;letter-spacing:.1em;transform:rotate(-8deg);box-shadow:4px 6px 0 #00000012}.sticker-art:after{content:'PEEL HERE';font-size:6px;letter-spacing:.15em}.sleeve-art{width:74px;height:74px;background:#e7d3b1;border:1px solid #bda584;transform:rotate(6deg);display:grid;place-items:center;font-size:7px;letter-spacing:.1em;position:relative;box-shadow:4px 5px 0 #0001}.sleeve-art:before{content:'';width:70px;height:70px;position:absolute;left:22px;border-radius:50%;background:radial-gradient(circle,#e9d7bc 0 2px,#a93446 3px 15px,#232520 16px 26px,#45483c 27px 28px,#232520 29px);z-index:-1}.heart-art{color:#ae3444;font-size:80px;line-height:1;transform:rotate(-8deg)}.adaptor-art{font-size:78px;line-height:1;color:#b9863e}.gift-art{font-size:65px;line-height:1}
    @keyframes spin{to{transform:rotate(360deg)}}@media(max-width:420px){.sheet{padding:30px 21px 23px}h2{font-size:25px}.coupon{font-size:16px}.disc{width:220px;height:220px}.money{font-size:48px}}
    .stamp-art{border:3px double #756e4d;border-radius:3px;background:#f1e8cf;color:#756e4d;font-size:9px;font-weight:800;letter-spacing:.12em;text-align:center;width:90px;padding:12px 5px;transform:rotate(-10deg)}.key-label{display:block;font-size:12px;margin:18px 0 6px}.preview-key{display:block;width:100%;font:16px/1.4 ui-monospace,monospace;min-height:46px;border:1px solid #aaa994;border-radius:7px;padding:10px;color:#233e35;background:#fffdf8}.preview-key:focus-visible{outline:3px solid #13776e;outline-offset:2px}
    .intro-art{transition:transform .35s ease,opacity .35s ease,clip-path .35s ease}.sleeve-art:before{transition:left .35s ease}.sticker-art.is-opening{transform:rotate(-22deg) translate(-12px,-14px);clip-path:polygon(0 0,100% 0,80% 72%,0 100%);opacity:.55}.sleeve-art.is-opening:before{left:62px}.heart-art.is-opening{transform:rotate(12deg) scale(1.18);opacity:.55}.adaptor-art{width:70px;height:70px;border:12px solid #bf934c;border-radius:50%;background:radial-gradient(circle,#f8f4eb 0 7px,#bf934c 8px 14px,transparent 15px);box-shadow:2px 3px 0 #0001}.adaptor-art:before,.adaptor-art:after{content:'';position:absolute;inset:12px -3px;background:#bf934c;transform:rotate(30deg)}.adaptor-art:after{transform:rotate(-30deg)}.adaptor-art.is-opening{transform:rotate(270deg)}.stamp-art.is-opening{transform:rotate(-4deg) scale(1.12);opacity:.55}
    @media(prefers-reduced-motion:reduce){.disc,.intro-art,.sleeve-art:before{transition:none}.pending{animation:none}}
    @media print{:host{display:none!important}}
  `;

  function pathOf(value) { return String(value || '/').replace(/\/+$/, '') || '/'; }
  function routeFor(prize, config) { return pathOf(config.routes?.[prize.id] || prize.route || '/'); }
  function onRoute(prize, route, config) {
    if (prize === FOOTER) return PRIZES.some(item => item !== FOOTER && routeFor(item, config) === route);
    return routeFor(prize, config) === route;
  }
  function abortError() { const error = new Error('Hunt request cancelled'); error.name = 'AbortError'; return error; }
  function plain(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
  function cleanText(value, max = 600) { return typeof value === 'string' && value.length <= max ? value : ''; }
  function parseTime(value) { const at = typeof value === 'number' ? value : Date.parse(value); return Number.isFinite(at) && at > 0 && at <= Date.now() + 60000 ? at : null; }
  function recordOf(value, mode) {
    if (!plain(value) || !BY_ID.has(value.id || value.prizeId) || !STATES.has(value.state)) throw new Error('Unrecognized prize state');
    if(value.id&&value.prizeId&&value.id!==value.prizeId)throw new Error('Mismatched prize state');
    const id = value.id || value.prizeId;
    const verified = value.redemptionVerified === true && value.redemptionSource === (mode === 'demo' ? 'demo' : 'common-ground');
    const state = ['available', 'redeemed'].includes(value.state) && !verified ? 'unknown' : value.state;
    return {id, state, redemptionVerified:verified, redemptionSource:verified ? value.redemptionSource : null, reason:cleanText(value.reason, 150)};
  }
  function stateOf(value, mode) {
    if (!plain(value) || value.schema !== 1 || value.mode !== mode || !Array.isArray(value.prizes) || value.prizes.length > PRIZES.length || !parseTime(value.checkedAt)) throw new Error('Unrecognized hunt state');
    const records = new Map();
    for (const raw of value.prizes) { const record = recordOf(raw, mode); if (records.has(record.id)) throw new Error('Duplicate prize state'); records.set(record.id, record); }
    return records;
  }
  function revealOf(value, id, mode) {
    if (!plain(value) || value.schema !== 1 || value.mode !== mode || value.prizeId !== id) throw new Error('Unrecognized prize reply');
    const record = recordOf(value, mode), prize = BY_ID.get(id);
    if (value.amount !== prize.amount || value.currency !== 'AUD') throw new Error('Prize amount does not match');
    const terms=cleanText(value.terms,1200);
    if(mode==='preview'&&(!Number.isFinite(value.testVoucherAmount)||value.testVoucherAmount<=0||value.testVoucherAmount>prize.amount||!terms))throw new Error('Test voucher terms unavailable');
    if(mode==='live'&&value.testVoucherAmount!==undefined)throw new Error('Test voucher cannot be used in live mode');
    const code = record.state === 'available' && typeof value.code === 'string' && /^[A-Z0-9][A-Z0-9_-]{2,63}$/.test(value.code) ? value.code : null;
    if (record.state === 'available' && !code) throw new Error('Prize code unavailable');
    let clue = null;
    if(value.clue!==undefined&&value.clue!==null){
      if(!plain(value.clue)||!prize.clueIndex||value.clue.index!==prize.clueIndex||!/^[A-Z][A-Z -]{0,29}$/.test(value.clue.word||''))throw new Error('Unrecognized prize clue');
      clue={index:value.clue.index,word:value.clue.word};
    }
    return {...record, code, clue, amount:prize.amount, currency:'AUD', terms, testVoucherAmount:mode==='preview'?value.testVoucherAmount:null};
  }
  async function boundedJSON(response, signal, max = 65536) {
    if (!response.ok || Number(response.headers?.get?.('content-length')) > max) throw new Error('Hunt service unavailable');
    if (signal.aborted) throw abortError();
    if (response.body?.getReader) {
      const reader = response.body.getReader(); const chunks = []; let size = 0;
      const cancel = () => { reader.cancel().catch(() => {}); };
      signal.addEventListener('abort', cancel, {once:true});
      try {
        while (true) { const part = await reader.read(); if (signal.aborted) throw abortError(); if (part.done) break; size += part.value.byteLength; if (size > max) throw new Error('Hunt response too large'); chunks.push(part.value); }
        const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        return JSON.parse(new TextDecoder().decode(bytes));
      } finally { signal.removeEventListener('abort', cancel); reader.cancel().catch(() => {}); }
    }
    const text = await response.text(); if (signal.aborted) throw abortError(); if (text.length > max) throw new Error('Hunt response too large'); return JSON.parse(text);
  }
  function createHttpAdapter(win, endpoint, mode, options = {}) {
    const base = new URL(endpoint, win.location.href);
    if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || !['demo','preview','live'].includes(mode)) throw new Error('Invalid hunt endpoint');
    const prefix = base.href.replace(/\/$/, '');
    async function request(path, requestOptions, externalSignal) {
      const headers = {...requestOptions.headers};
      if (mode === 'preview') {
        const token = options.getPreviewToken?.();
        if (typeof token !== 'string' || !token || token.length > 256 || /[\r\n]/.test(token)) throw new Error('Preview key required');
        headers['X-Hunt-Preview-Token'] = token;
      }
      const controller = new win.AbortController();
      const onAbort = () => controller.abort();
      if (externalSignal?.aborted) throw abortError();
      externalSignal?.addEventListener('abort', onAbort, {once:true});
      const timer = win.setTimeout(onAbort, 8000);
      try {
        const response = await win.fetch(prefix + path, {credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', cache:'no-store', ...requestOptions, headers, signal:controller.signal});
        return await boundedJSON(response, controller.signal);
      } finally { win.clearTimeout(timer); externalSignal?.removeEventListener('abort', onAbort); }
    }
    return {
      getState: ({signal} = {}) => request('/v1/state', {method:'GET', headers:{Accept:'application/json'}}, signal),
      reveal: ({prizeId, interaction, challenge, signal}) => request('/v1/reveal', {method:'POST', headers:{Accept:'application/json','Content-Type':'application/json'}, body:JSON.stringify({campaign:CAMPAIGN, prizeId, interaction, challenge:challenge || null})}, signal)
    };
  }

  function install(win, rawConfig = {}) {
    if (!win?.document) return null;
    if (win[CONTROLLER]) return win[CONTROLLER];
    const doc = win.document, config = {...rawConfig};
    const mode = ['live','preview'].includes(config.mode) ? config.mode : 'demo';
    let previewToken = '';
    let adapter = config.adapter || null;
    const authRequired = mode === 'preview' && Boolean(config.endpoint) && !adapter && config.previewAuth !== false;
    if (!adapter && config.endpoint) { try { adapter = createHttpAdapter(win, config.endpoint, mode, {getPreviewToken:()=>previewToken}); } catch (_) {} }
    let enabled = false, destroyed = false, epoch = 0, route = pathOf(win.location.pathname);
    let observer = null, routeTimer = null, stateTimer = null, scanFrame = null, stateRequest = null, modal = null, modalHost = null, modalRoot = null;
    let lastStateAt = 0, records = new Map(), busy = false, requestSerial=0;
    const statusVersions=new Map();
    const widgets = new Map();
    const listeners = [];
    const listen = (target, type, fn, options) => { target?.addEventListener(type, fn, options); listeners.push(() => target?.removeEventListener(type, fn, options)); };
    const validVisit = visit => enabled && !destroyed && visit === epoch && pathOf(win.location.pathname) === route;
    const node = (tag, text, cls) => { const element = doc.createElement(tag); if (text !== undefined) element.textContent = text; if (cls) element.className = cls; return element; };
    const button = (label, action, cls = 'action') => { const element = node('button', label, cls); element.type = 'button'; element.dataset.action = action; return element; };
    function makeShadowHost(kind) {
      const host = node('span'); host.setAttribute(OWNER, kind); const shadow = host.attachShadow({mode:'open'}); return {host, shadow};
    }
    function getSlot(prize) {
      let targets=doc.querySelectorAll(`[data-xt-hunt-slot="${prize.id}"]`),position='append';
      if(!targets.length){
        const configured=config.mounts?.[prize.id],selector=typeof configured==='string'?configured:configured?.selector;
        position=typeof configured==='object'?configured.position||'append':'append';
        if(typeof selector!=='string'||selector.length>400||!['append','before','after'].includes(position))return null;
        try{targets=doc.querySelectorAll(selector);}catch(_){return null;}
      }
      if(targets.length!==1)return null;
      const target=targets[0],parent=position==='append'?target:target.parentElement;
      if(!parent||target.closest(`[${OWNER}]`)||parent.closest('a,button,label,summary,select,textarea,input')||['HTML','HEAD','SCRIPT','STYLE'].includes(target.tagName))return null;
      return {target,position};
    }
    function updateWidget(widget) {
      const record = records.get(widget.prize.id);
      const state = record?.state || 'unknown'; widget.button.dataset.state = state;
      widget.status.textContent = state === 'redeemed' ? (mode === 'live' ? 'Claimed' : 'Claimed · test') : state === 'expired' ? 'Finished' : state === 'disabled' ? 'Paused' : '';
      // A revealed or copied code never changes the icon to Claimed.
      widget.button.setAttribute('aria-label', widget.prize.label + (state === 'redeemed' ? ', ' + widget.status.textContent : ''));
    }
    function mount(prize, placement) {
      const {target:slot,position}=placement;
      const {host, shadow} = makeShadowHost('widget'); host.dataset.prizeId = prize.id;
      shadow.append(node('style', WIDGET_CSS));
      const control = button('', 'open', 'object'); const art = node('span', undefined, 'art ' + prize.kind); art.setAttribute('aria-hidden', 'true');
      if (prize.kind === 'gift') art.append(node('span', '', 'bow'));
      if (prize.kind === 'sticker') { art.append(node('span', 'USED'), node('small', 'LOOK CLOSER')); }
      control.append(art); if (mode !== 'live') control.append(node('span','TEST','test'));
      const status = node('span', '', 'status'); status.setAttribute('aria-live', 'polite'); shadow.append(control, status);
      const click = event => { if (event.target.closest?.('button') !== control) return; event.preventDefault(); event.stopPropagation(); open(prize.id, control); };
      shadow.addEventListener('click', click);
      if(position==='append')slot.append(host);else slot.insertAdjacentElement(position==='before'?'beforebegin':'afterend',host);
      const widget = {prize, slot, position, host, shadow, button:control, status, remove() { shadow.removeEventListener('click', click); host.remove(); }};
      widgets.set(prize.id, widget); updateWidget(widget);
    }
    function clearWidgets() { for (const widget of widgets.values()) widget.remove(); widgets.clear(); }
    function close(restore = true) {
      if (!modal) return;
      const previous = modal; modal = null; previous.request?.abort();
      if(previous.animation!==undefined)win.clearTimeout(previous.animation);
      try { if (previous.dialog.open && typeof previous.dialog.close === 'function') previous.dialog.close(); else previous.dialog.removeAttribute('open'); } catch (_) { previous.dialog.removeAttribute('open'); }
      previous.dialog.remove();
      if (restore && enabled && previous.opener?.isConnected && pathOf(win.location.pathname) === route) previous.opener.focus({preventScroll:true});
    }
    function teardownVisit() { epoch++; stateRequest?.abort(); stateRequest = null; busy = false; close(false); clearWidgets(); }
    function ensureModalHost() {
      if (modalHost?.isConnected) return;
      const value = makeShadowHost('dialog'); modalHost = value.host; modalRoot = value.shadow;
      modalRoot.append(node('style', DIALOG_CSS)); doc.body.append(modalHost);
      modalRoot.addEventListener('click', event => {
        if (!modal) return;
        if (event.target === modal.dialog) { const r = modal.dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close(); return; }
        const action = event.target.closest?.('[data-action]'); if (!action) return;
        event.preventDefault(); event.stopPropagation();
        switch (action.dataset.action) {
          case 'close': close(); break;
          case 'solve': solve(modal); break;
          case 'retry': reveal(modal); break;
          case 'flip': flip(modal); break;
          case 'runout': if (modal.side === 'B') reveal(modal); break;
          case 'copy': copyCode(modal); break;
          case 'unlock': unlock(modal); break;
          case 'change-key': previewToken=''; records.clear(); for(const widget of widgets.values()) updateWidget(widget); authentication(modal); break;
        }
      });
      modalRoot.addEventListener('keydown', event => {
        if (!modal) return;
        if (event.key === 'Enter' && event.target === modal.keyInput) {event.preventDefault();unlock(modal);return;}
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
        if (event.key === 'Tab') {
          const controls = [...modal.dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex="0"]')].filter(item => !item.hidden);
          const first = controls[0], last = controls.at(-1), active = modalRoot.activeElement;
          if (first && ((event.shiftKey && active === first) || (!event.shiftKey && active === last))) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
        }
      });
    }
    function bodyOf(current) { current.body.replaceChildren(); return current.body; }
    function heading(current, title, detail) { const body = bodyOf(current); const h = node('h2', title); h.id = 'xt-hunt-title'; body.append(h); if (detail) body.append(node('p', detail)); return body; }
    function authentication(current) {
      current.result=null;current.keyInput=null;current.live.textContent='';
      const body=heading(current,'Open the test hunt.','Enter the preview key to test these presents.');
      const label=node('label','Preview key','key-label');label.htmlFor='xt-hunt-preview-key';
      const input=node('input',undefined,'preview-key');input.type='password';input.id='xt-hunt-preview-key';input.maxLength=256;input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocapitalize','none');
      body.append(label,input,button('Start testing','unlock'));current.keyInput=input;
    }
    function unlock(current) {
      if(!stillCurrent(current)||!current.keyInput)return;
      const value=current.keyInput.value.trim();
      if(!value||/[\r\n]/.test(value)){current.live.textContent='Enter the preview key to continue.';return;}
      previewToken=value;current.keyInput.value='';current.keyInput=null;current.live.textContent='';
      if(current.prize.kind==='gift'){heading(current,'You found a little present.');reveal(current);}else intro(current);
      refresh(true);
    }
    function intro(current) {
      const prize = current.prize;
      if (prize.kind === 'record') {
        heading(current, 'Every record has another side.', 'Something has been left in the grooves.');
        const disc = node('div', undefined, 'disc'); disc.dataset.side = 'A';
        const runout = button('', 'runout', 'runout'); runout.disabled = true; runout.setAttribute('aria-label', 'Read the runout groove'); runout.append(node('span', 'CROSSTALK · 2026'));
        const label = node('div', undefined, 'disc-label'); label.append(node('span','A'));
        disc.append(runout,label); current.body.append(disc);
        const actions = node('div', undefined, 'puzzle-actions'); actions.append(button('Flip to side B','flip')); current.body.append(actions);
        current.disc = disc; current.runout = runout; current.side = 'A'; return;
      }
      const titles = {sticker:'There’s something under this sticker.', sleeve:'This sleeve feels a little full.', heart:'Someone left you a little love.', adaptor:'This one has another turn in it.',stamp:'A test pressing, just for you.'};
      heading(current, titles[prize.kind] || 'A little present, tucked away.');
      const illustration = node('div', undefined, 'illustration');
      const art = node('div', prize.kind === 'sticker' ? 'USED' : prize.kind === 'sleeve' ? 'CROSSTALK' : prize.kind === 'heart' ? '♥' : prize.kind === 'stamp' ? 'TEST PRESSING' : '', 'intro-art '+prize.kind+'-art');
      art.setAttribute('aria-hidden','true'); illustration.append(art); current.body.append(illustration, button(prize.action,'solve'));
    }
    function solve(current) {
      if(!stillCurrent(current)||current.busy||current.solving)return;
      current.solving=true;current.body.querySelector('[data-action=solve]').disabled=true;
      current.body.querySelector('.intro-art')?.classList.add('is-opening');
      const finish=()=>{current.animation=undefined;current.solving=false;if(stillCurrent(current))reveal(current);};
      if(win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)finish();else current.animation=win.setTimeout(finish,380);
    }
    function flip(current) {
      if (modal !== current || current.side !== 'A') return;
      current.side = 'B'; current.disc.dataset.side = 'B'; current.disc.querySelector('.disc-label span').textContent = 'B'; current.runout.disabled = false;
      current.body.querySelector('[data-action=flip]').remove(); current.body.append(node('p', 'A closer look can be rewarding.', 'footer-hint'));
      current.runout.focus({preventScroll:true});
    }
    function open(id, opener) {
      if (!enabled || destroyed || !BY_ID.has(id) || !onRoute(BY_ID.get(id), pathOf(win.location.pathname), config)) return;
      if (modal?.prize.id === id) return;
      if (pathOf(win.location.pathname) !== route) scan();
      close(false); ensureModalHost();
      const dialog = node('dialog'); dialog.setAttribute('aria-modal','true'); dialog.setAttribute('aria-labelledby','xt-hunt-title');
      const sheet = node('section',undefined,'sheet'); const exit = button('×','close','close'); exit.setAttribute('aria-label','Close this present');
      const eyebrow = node('p',undefined,'eyebrow'); if (mode !== 'live') eyebrow.append(node('span',mode==='preview'?'TEST HUNT · TEST COUPONS':'TEST HUNT · DEMO ONLY','preview'), node('br')); eyebrow.append(doc.createTextNode('Crosstalk Christmas hunt'));
      const body = node('div'); const live = node('p','','live'); live.setAttribute('role','status'); live.setAttribute('aria-live','polite');
      sheet.append(exit,eyebrow,body,live); dialog.append(sheet); modalRoot.append(dialog);
      const current = {prize:BY_ID.get(id), dialog, body, live, opener, visit:epoch, request:null, busy:false, result:null, side:'A'}; modal = current;
      dialog.addEventListener('cancel', event => {event.preventDefault();close();});
      if(authRequired&&!previewToken)authentication(current);else if (current.prize.kind === 'gift') heading(current,'You found a little present.'); else intro(current);
      try { if (typeof dialog.showModal === 'function') dialog.showModal(); else {dialog.setAttribute('open','');dialog.dataset.fallback='true';} } catch (_) {dialog.setAttribute('open','');dialog.dataset.fallback='true';}
      exit.focus({preventScroll:true});
      if (current.prize.kind === 'gift' && (!authRequired || previewToken)) reveal(current);
    }
    function stillCurrent(current) { return modal === current && validVisit(current.visit) && current.dialog.isConnected; }
    function renderResult(current, result) {
      current.result = result;
      const title = result.state === 'available' ? 'A little Christmas bonus.' : result.state === 'redeemed' ? (mode !== 'live' ? 'This test prize has been claimed.' : 'This one has been claimed.') : result.state === 'expired' ? 'This present has finished.' : result.state === 'disabled' ? 'This present is taking a break.' : 'We couldn’t check this present.';
      const body = heading(current,title);
      if (result.state === 'available') {
        body.append(node('span','A$'+result.amount,'money'));
        if(mode==='preview')body.append(node('p',`Test code deducts A$${result.testVoucherAmount.toFixed(2)}; launch prize A$${result.amount}.`,'terms'));
        body.append(node('p',mode !== 'live' ? 'A test code for this preview only.' : 'Your discount code is ready to copy.'));
        const box = node('div',undefined,'codebox'); const code = node('code',result.code,'coupon'); box.append(code,button('Copy','copy','copy')); body.append(box);
        if (mode !== 'demo') body.append(node('p','Revealing a code does not reserve it. The first eligible checkout to use it takes the prize.','muted'));
      } else if (result.state === 'redeemed') body.append(node('p', mode === 'demo' ? 'This is a simulated redemption for testing.' : 'It has already been redeemed at checkout. There may be another present waiting elsewhere.'));
      else if (result.state === 'unknown') body.append(node('p','Please try again in a moment.'),button('Check again','retry','action secondary'));
      if (result.terms) body.append(node('p',result.terms,'terms'));
      if (result.clue) { const clue = node('div',undefined,'clue'); clue.append(node('small','Clue '+result.clue.index+' of 4'),node('strong',result.clue.word,'word')); body.append(clue); }
    }
    async function reveal(current) {
      if (!stillCurrent(current) || current.busy || (current.prize.kind === 'record' && current.side !== 'B')) return;
      current.busy = true; current.result = null; current.request = new win.AbortController();
      const request = current.request, sequence=++requestSerial;
      for (const control of current.body.querySelectorAll('button')) control.disabled = true;
      current.live.replaceChildren(node('span','','pending'),doc.createTextNode('Checking your present…'));
      try {
        if (!adapter || typeof adapter.reveal !== 'function') throw new Error('Hunt is not configured');
        const raw = await adapter.reveal({prizeId:current.prize.id, interaction:current.prize.interaction, challenge:current.prize.kind === 'record' ? {side:'B',runout:true} : null, signal:request.signal});
        if (request.signal.aborted || !stillCurrent(current)) return;
        let result = revealOf(raw,current.prize.id,mode);
        const known=records.get(result.id);
        const provenRedemption=result.state==='redeemed'&&result.redemptionVerified;
        const retainKnown=!provenRedemption&&known&&((known.state==='redeemed'&&known.redemptionVerified)||(statusVersions.get(result.id)||0)>sequence);
        const observation=retainKnown?known:recordOf(result,mode);
        if(retainKnown)result={...result,...known,code:known.state==='available'&&result.state==='available'?result.code:null};
        // A state response may confirm availability, but only an actual reveal
        // response can provide a code. Never upgrade an older no-code result
        // into an apparently revealed prize.
        if(result.state==='available'&&!result.code)result={...result,state:'unknown',redemptionVerified:false,redemptionSource:null};
        records.set(result.id, observation);
        statusVersions.set(result.id,Math.max(sequence,statusVersions.get(result.id)||0));
        const widget = widgets.get(result.id); if (widget) updateWidget(widget);
        current.live.textContent=''; renderResult(current,result);
      } catch (error) {
        if (!stillCurrent(current) || request.signal.aborted) return;
        heading(current,'We couldn’t open this present just now.','Please try again in a moment.');
        current.body.append(button('Try again','retry','action secondary')); current.live.textContent='';
        if(authRequired)current.body.append(button('Change preview key','change-key','action secondary'));
      } finally { if (modal === current) {current.busy=false;current.request=null;} }
    }
    async function copyCode(current) {
      if (!stillCurrent(current) || current.result?.state !== 'available' || !current.result.code) return;
      const code = current.result.code;
      try {
        if (!win.navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await win.navigator.clipboard.writeText(code); if (stillCurrent(current)&&current.result?.code===code) current.live.textContent='Copied.';
      } catch (_) { if (stillCurrent(current)&&current.result?.code===code) current.live.textContent='Select the code above to copy it.'; }
    }
    async function refresh(force = false) {
      if (!enabled || destroyed || !widgets.size || stateRequest || (!force && Date.now() - lastStateAt < 15000)) return;
      if (!adapter || typeof adapter.getState !== 'function' || (authRequired&&!previewToken)) return;
      const visit = epoch, request = new win.AbortController(),sequence=++requestSerial; stateRequest=request;busy=true;
      try {
        const raw=await adapter.getState({signal:request.signal});
        if (request.signal.aborted || !validVisit(visit)) return;
        const next=stateOf(raw,mode);
        // Each campaign voucher is single-use. A slower available response must
        // never reverse a CG-verified redemption seen by a newer reveal.
        // Other states use request ordering, so a later availability check can
        // legitimately reactivate a paused/expired prize without a stale reveal
        // undoing a newer unavailable observation.
        for(const prize of PRIZES){
          const id=prize.id,known=records.get(id),version=statusVersions.get(id)||0;
          const incoming=next.get(id),provenRedemption=incoming?.state==='redeemed'&&incoming.redemptionVerified;
          if(!provenRedemption&&known&&((known.state==='redeemed'&&known.redemptionVerified)||version>sequence))next.set(id,known);
          else if(!next.has(id))next.set(id,{id,state:'unknown',redemptionVerified:false,redemptionSource:null,reason:''});
          statusVersions.set(id,Math.max(sequence,version));
        }
        records=next;lastStateAt=Date.now();for(const widget of widgets.values())updateWidget(widget);
        const current=modal,record=current&&records.get(current.prize.id);
        if(current?.result&&record&&['redeemed','expired','disabled','unknown'].includes(record.state)&&current.result.state!==record.state)renderResult(current,{...current.result,...record,code:null});
      } catch (_) { /* Keep previously verified state; an outage cannot invent a claim. */ }
      finally {if(stateRequest===request){stateRequest=null;busy=false;}}
    }
    function scan() {
      scanFrame=null;if(!enabled||destroyed||!doc.body)return;
      const next=pathOf(win.location.pathname);
      if(next!==route){teardownVisit();route=next;lastStateAt=0;}
      for(const [id,widget] of widgets){const place=getSlot(widget.prize),parent=widget.position==='append'?widget.slot:widget.slot.parentElement;if(!onRoute(widget.prize,route,config)||!widget.host.isConnected||place?.target!==widget.slot||place?.position!==widget.position||widget.host.parentElement!==parent){widget.remove();widgets.delete(id);if(modal?.prize.id===id)close(false);}}
      for(const prize of PRIZES){if(!onRoute(prize,route,config)||widgets.has(prize.id))continue;const place=getSlot(prize);if(place?.target.isConnected)mount(prize,place);}
      refresh();
    }
    function scheduleScan() {if(enabled&&!scanFrame)scanFrame=win.requestAnimationFrame(scan);}
    function start() {
      if(enabled||destroyed)return;enabled=true;epoch++;route=pathOf(win.location.pathname);
      observer=new win.MutationObserver(changes=>{
        if(changes.some(change=>[...change.addedNodes,...change.removedNodes].some(item=>item.nodeType!==1||!item.hasAttribute?.(OWNER))))scheduleScan();
      });
      observer.observe(doc.body||doc.documentElement,{childList:true,subtree:true});
      const routeEvent=()=>{if(pathOf(win.location.pathname)!==route){teardownVisit();route=pathOf(win.location.pathname);lastStateAt=0;}scheduleScan();};
      listen(win,'popstate',routeEvent,{passive:true});listen(win,'pageshow',routeEvent,{passive:true});
      listen(win.navigation,'currententrychange',routeEvent);listen(win,'focus',()=>refresh(true),{passive:true});
      listen(doc,'visibilitychange',()=>{if(!doc.hidden)refresh(true);});
      // No History API patch. The fallback observes URL-only SPA changes even
      // when the app replaces its DOM later or the Navigation API is absent.
      if(!win.navigation)routeTimer=win.setInterval(()=>{if(pathOf(win.location.pathname)!==route)routeEvent();},250);
      stateTimer=win.setInterval(()=>{if(!doc.hidden)refresh();},30000);
      scan();
    }
    function stop() {
      if(!enabled)return;enabled=false;teardownVisit();observer?.disconnect();observer=null;
      if(routeTimer!==null)win.clearInterval(routeTimer);routeTimer=null;
      if(stateTimer!==null)win.clearInterval(stateTimer);stateTimer=null;
      if(scanFrame!==null)win.cancelAnimationFrame(scanFrame);scanFrame=null;
      while(listeners.length)listeners.pop()();modalHost?.remove();modalHost=null;modalRoot=null;records.clear();statusVersions.clear();lastStateAt=0;previewToken='';
    }
    const controller={version:VERSION,setEnabled(value){if(value===true)start();else stop();},refresh(){return refresh(true);},rescan:scheduleScan,
      status(){return {version:VERSION,enabled,mode,route,widgets:[...widgets.keys()],dialog:modal?.prize.id||null,busy};},
      destroy(){stop();destroyed=true;if(win[CONTROLLER]===controller)delete win[CONTROLLER];}};
    win[CONTROLLER]=controller;
    if(config.enabled===true)start();
    return controller;
  }
  return {VERSION,CAMPAIGN,PRIZES,install,createHttpAdapter,stateOf,revealOf,pathOf};
});
