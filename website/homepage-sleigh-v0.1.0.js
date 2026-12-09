/* A hand-drawn white-line sleigh for Crosstalk's existing homepage hero. */
(() => {
  'use strict';
  const HOME = '#article.homepage .xt-hero';
  const CLASS = 'xt-sleigh';
  const STYLE = 'xt-sleigh-style';
  // No image generation or external asset: the three deer, reins and sleigh
  // are deliberately spare paths in a single inline SVG.
  const svg = `<svg viewBox="0 0 480 122" role="presentation" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <g fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M282 63 Q315 55 351 63 M282 69 Q315 64 351 68"/>
      <g transform="translate(8 0)">
        <path d="M23 55 Q42 44 66 49 L82 58 L71 65 L40 65 L25 61 L18 53 M73 56 L83 48 L88 41 L94 41 L98 48 L91 54 L85 56 M89 40 L85 29 L80 24 M89 38 L94 28 L97 23 M83 29 L75 26 M93 30 L102 27 M97 45 L103 45 M35 64 L29 82 L18 87 M55 65 L52 83 L60 89 M70 63 L77 77 L85 81 M25 55 L16 45"/>
        <path d="M32 48 Q50 40 69 47"/>
      </g>
      <g transform="translate(99 2)">
        <path d="M23 55 Q42 44 66 49 L82 58 L71 65 L40 65 L25 61 L18 53 M73 56 L83 48 L88 41 L94 41 L98 48 L91 54 L85 56 M89 40 L85 29 L80 24 M89 38 L94 28 L97 23 M83 29 L75 26 M93 30 L102 27 M97 45 L103 45 M35 64 L29 82 L18 87 M55 65 L52 83 L60 89 M70 63 L77 77 L85 81 M25 55 L16 45"/>
        <path d="M32 48 Q50 40 69 47"/>
      </g>
      <g transform="translate(190 4)">
        <path d="M23 55 Q42 44 66 49 L82 58 L71 65 L40 65 L25 61 L18 53 M73 56 L83 48 L88 41 L94 41 L98 48 L91 54 L85 56 M89 40 L85 29 L80 24 M89 38 L94 28 L97 23 M83 29 L75 26 M93 30 L102 27 M97 45 L103 45 M35 64 L29 82 L18 87 M55 65 L52 83 L60 89 M70 63 L77 77 L85 81 M25 55 L16 45"/>
        <path d="M32 48 Q50 40 69 47"/>
      </g>
      <path d="M350 65 L363 79 Q378 89 428 85 L452 72 M360 68 Q365 55 378 52 L414 52 Q431 56 437 70 M358 82 Q370 99 416 99 Q446 99 455 88 M364 102 Q409 112 448 97 M372 51 Q374 38 384 34 Q393 34 397 41 L397 52 M383 34 Q381 22 393 19 Q404 22 402 33 L395 38 M377 23 Q386 11 402 16 L414 24 M414 24 Q415 28 410 28 M392 45 Q405 44 415 51 M367 58 Q359 60 352 67 M420 56 L431 50"/>
      <path d="M355 69 Q347 60 337 62 M443 80 L455 76"/>
    </g>
  </svg>`;
  const css = `
    ${HOME}{position:relative;overflow:hidden}
    ${HOME} .${CLASS}{position:absolute;z-index:2;left:100%;top:4%;width:44%;max-width:470px;min-width:250px;
      pointer-events:none;filter:drop-shadow(0 1px 2px #10102299);opacity:.82;
      animation:xt-sleigh-cross 23s linear infinite}
    ${HOME} .${CLASS} svg{display:block;width:100%;height:auto}
    @keyframes xt-sleigh-cross{from{left:100%;transform:translateX(0)}to{left:0;transform:translateX(-100%)}}
    @media(max-width:590px){${HOME} .${CLASS}{top:4%;width:62%;min-width:205px;opacity:.76}}
    @media(prefers-reduced-motion:reduce){${HOME} .${CLASS}{animation:none;left:auto;right:2%;top:3%;width:34%;min-width:145px;opacity:.55}}
  `;
  function mount() {
    if (location.pathname.replace(/\/+$/,'') !== '') return;
    const hero=document.querySelector(HOME);
    if (!hero || hero.querySelector(`.${CLASS}`)) return;
    if(!document.getElementById(STYLE)) {
      const style=document.createElement('style');style.id=STYLE;style.textContent=css;document.head.appendChild(style);
    }
    const overlay=document.createElement('span');overlay.className=CLASS;
    overlay.setAttribute('aria-hidden','true');overlay.innerHTML=svg;
    hero.appendChild(overlay);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports={svg,css};
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true}); else mount();
  new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});
})();
