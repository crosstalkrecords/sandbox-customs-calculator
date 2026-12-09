/* A small white-line sleigh for Crosstalk's existing homepage art. */
(() => {
  'use strict';
  const HOME = '#article.homepage .xt-hero';
  const CLASS = 'xt-sleigh';
  const STYLE = 'xt-sleigh-style';
  // Each deer faces left, in the direction of travel. The independent bobbing
  // cycles drift against each journey through the header.
  const deer = (x, y, index) => `<g transform="translate(${x} ${y})" class="xt-deer xt-deer-${index}">
    <g class="xt-deer-bob"><g transform="translate(120 0) scale(-1 1)">
      <path d="M23 55 Q42 44 66 49 L82 58 L71 65 L40 65 L25 61 L18 53 M73 56 L83 48 L88 41 L94 41 L98 48 L91 54 L85 56 M89 40 L85 29 L80 24 M89 38 L94 28 L97 23 M83 29 L75 26 M93 30 L102 27 M97 45 L103 45 M25 55 L16 45"/>
      <path d="M32 48 Q50 40 69 47 M44 47 L42 64 M54 47 L51 65 M72 53 Q79 60 76 66 M31 59 Q37 62 42 61"/>
      <path class="xt-deer-front-leg" d="M35 64 L29 82 L18 87 M70 63 L77 77 L85 81"/>
      <path class="xt-deer-back-leg" d="M55 65 L52 83 L60 89"/>
    </g></g></g>`;
  const svg = `<svg viewBox="0 0 480 122" role="presentation" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <g fill="none" stroke="white" stroke-width="2.55" stroke-linecap="round" stroke-linejoin="round">
      <path d="M282 63 Q315 55 351 63 M282 69 Q315 64 351 68"/>
      ${deer(8,0,1)}${deer(99,2,2)}${deer(190,4,3)}
      <g class="xt-sleigh-rider">
        <path d="M350 65 L363 79 Q378 89 428 85 L452 72 M360 68 Q365 55 378 52 L414 52 Q431 56 437 70 M358 82 Q370 99 416 99 Q446 99 455 88 M364 102 Q409 112 448 97 M372 51 Q374 38 384 34 Q393 34 397 41 L397 52 M383 34 Q381 22 393 19 Q404 22 402 33 L395 38 M377 23 Q386 11 402 16 L414 24 M414 24 Q415 28 410 28 M392 45 Q405 44 415 51 M367 58 Q359 60 352 67 M420 56 L431 50"/>
        <path d="M355 69 Q347 60 337 62 M443 80 L455 76 M375 66 Q399 73 430 68 M382 76 Q393 80 407 78 M385 28 L377 30 L384 34 Q382 40 391 41 M385 26 Q391 29 397 26 M407 51 Q401 42 409 32 L420 27 Q431 31 433 47 L421 52 M411 31 L411 25 M421 27 L422 21 M378 53 Q367 51 362 57"/>
      </g>
    </g>
  </svg>`;
  const css = `
    ${HOME}{position:relative;overflow:hidden;padding:0!important}
    ${HOME} .xt-hero-img{box-shadow:none!important}
    ${HOME} .${CLASS}{position:absolute;z-index:2;left:0;top:0;width:22%;max-width:235px;min-width:160px;
      pointer-events:none;filter:drop-shadow(0 1px 2px #10102299);opacity:.82;
      transform:translate3d(-150%,-150%,0)}
    ${HOME} .${CLASS} svg{display:block;width:100%;height:auto;animation:xt-sleigh-float 3.8s ease-in-out infinite alternate}
    ${HOME} .xt-deer-bob{animation:xt-deer-bob .71s ease-in-out infinite alternate}
    ${HOME} .xt-deer-2 .xt-deer-bob{animation-duration:.83s;animation-delay:-.29s}
    ${HOME} .xt-deer-3 .xt-deer-bob{animation-duration:.67s;animation-delay:-.44s}
    ${HOME} .xt-deer-front-leg{transform-origin:35px 64px;animation:xt-deer-step .62s ease-in-out infinite alternate}
    ${HOME} .xt-deer-back-leg{transform-origin:55px 65px;animation:xt-deer-step .62s ease-in-out -.31s infinite alternate-reverse}
    ${HOME} .${CLASS}.xt-sleigh-fallback{animation:xt-sleigh-fallback 22s linear infinite}
    @keyframes xt-sleigh-fallback{from{left:100%;top:-9%;transform:translateX(0)}to{left:0;top:14%;transform:translateX(-100%)}}
    @keyframes xt-sleigh-float{0%{transform:translateY(2px) rotate(-.7deg)}30%{transform:translateY(-2px) rotate(.3deg)}67%{transform:translateY(1px) rotate(-.3deg)}100%{transform:translateY(-3px) rotate(.6deg)}}
    @keyframes xt-deer-bob{from{transform:translateY(1px)}to{transform:translateY(-2px)}}
    @keyframes xt-deer-step{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}
    @media(max-width:590px){
      ${HOME}{height:auto!important;aspect-ratio:41/18!important}
      ${HOME} .xt-hero-img{height:auto!important;aspect-ratio:41/18!important;object-fit:cover!important}
      ${HOME} .${CLASS}{width:42%;min-width:120px;opacity:.76}
    }
    @media(prefers-reduced-motion:reduce){${HOME} .${CLASS}{left:auto;right:2%;top:2%;width:22%;min-width:120px;opacity:.55;transform:none}
      ${HOME} .${CLASS}.xt-sleigh-fallback{animation:none}
      ${HOME} .${CLASS} svg,${HOME} .xt-deer-bob,${HOME} .xt-deer-front-leg,${HOME} .xt-deer-back-leg{animation:none}}
  `;
  const ROUTES = ['upper', 'lower', 'right', 'left'];
  function chooseRoute(previous, random = Math.random) {
    const available = ROUTES.filter(route => route !== previous);
    return available[Math.min(available.length - 1, Math.floor(random() * available.length))];
  }
  function flightFrames(route, w, h, sw, sh, drift = 0) {
    const j = Math.max(-1, Math.min(1, drift));
    const p = route === 'upper' ? [
      [w + sw, -sh * .7, -3], [w * .82, -sh * .15, -1],
      [w * .22, h * (.03 + j * .02), 2], [-sw, h * (.13 + j * .025), 4]
    ] : route === 'lower' ? [
      [w + sw, h + sh * .3, 3], [w * .8, h - sh * .68, 1],
      [w * .18, h - sh * (.95 + j * .08), -2], [-sw, h + sh * .22, -4]
    ] : route === 'right' ? [
      [w + sw * .7, -sh, -7], [w - sw * .22, h * .08, -4],
      [w - sw * (.48 + j * .05), h * .72, 3], [w - sw * .58, h + sh, 7]
    ] : [
      [w * .2, -sh, -7], [w * .08, h * .08, -3],
      [-sw * (.2 + j * .07), h * .7, 4], [-sw, h + sh * .5, 7]
    ];
    return p.map(([x, y, angle], index) => ({
      offset: [0, .2, .76, 1][index],
      opacity: index === 0 || index === 3 ? 0 : .82,
      transform: `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${angle}deg)`
    }));
  }
  let current = null;
  function mount() {
    if (current && !current.overlay.isConnected) { current.stop(); current = null; }
    if (location.pathname.replace(/\/+$/,'') !== '') return;
    const hero=document.querySelector(HOME);
    if (!hero || hero.querySelector(`.${CLASS}`)) return;
    if(!document.getElementById(STYLE)) {
      const style=document.createElement('style');style.id=STYLE;style.textContent=css;document.head.appendChild(style);
    }
    const overlay=document.createElement('span');overlay.className=CLASS;
    overlay.setAttribute('aria-hidden','true');overlay.innerHTML=svg;
    hero.appendChild(overlay);
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let animation=null, previous='', first=true;
    function fly() {
      if (!overlay.isConnected || motion.matches) return;
      if (!overlay.animate){overlay.classList.add('xt-sleigh-fallback');return;}
      animation?.cancel();
      const w=hero.clientWidth, h=hero.clientHeight, sw=overlay.offsetWidth, sh=overlay.offsetHeight;
      const route=first?'upper':chooseRoute(previous); first=false; previous=route;
      animation=overlay.animate(flightFrames(route,w,h,sw,sh,Math.random()*2-1),{
        duration:(route==='upper'||route==='lower'?18000:13000)+Math.round(Math.random()*4000),
        easing:'linear',fill:'both'
      });
      animation.onfinish=()=>{if(overlay.isConnected && !motion.matches) fly();};
    }
    function onMotionChange(){animation?.cancel();animation=null;if(!motion.matches)fly();}
    motion.addEventListener?.('change',onMotionChange);
    current={overlay,stop(){animation?.cancel();motion.removeEventListener?.('change',onMotionChange);}};
    fly();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports={svg,css,chooseRoute,flightFrames};
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true}); else mount();
  new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});
})();
