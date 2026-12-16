/* Append a completed copy to the byte-verified inactive duplicate's JavaScript.
 * Default OFF. Replace only the reviewed public configuration and immutable
 * asset URL/SRI. Never put a preview key, coupon code or private map here.
 */
(function () {
  'use strict';
  const config = {
    enabled: false,
    mode: 'preview',
    endpoint: '',
    mounts: {},
    routes: {}
  };
  const source = ''; // Immutable commit URL for christmas-prize-hunt-v0.1.0-draft.js.
  const integrity = ''; // sha384-... of the exact delivered module bytes.
  const scriptId = 'xt-christmas-hunt-module';
  if (config.enabled !== true) {
    window.__xtChristmasHunt?.setEnabled(false);
    return;
  }
  if (!source || !integrity || !config.endpoint) return;
  if (window.__xtChristmasHunt) return;
  if (document.getElementById(scriptId)) return;
  window.CrosstalkChristmasHuntConfig = config;
  const script = document.createElement('script');
  script.id = scriptId;
  script.src = source;
  script.integrity = integrity;
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  script.defer = true;
  script.onerror = () => { script.remove(); };
  document.head.appendChild(script);
})();
