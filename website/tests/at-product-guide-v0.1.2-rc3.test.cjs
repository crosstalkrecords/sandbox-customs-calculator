const assert = require('node:assert/strict');
const guide = require('./crosstalk-at-product-guide-rc3-candidate.js');

class Element {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {};
    this.listeners = {}; this.textContent = ''; this.className = ''; }
  get isConnected() { return Boolean(this.parentElement); }
  appendChild(child) { this.children.push(child); child.parentElement = this; return child; }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  remove() { if (this.parentElement) this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1); this.parentElement = null; }
}
global.document = { createElement: tag => new Element(tag) };
global.window = { location: { origin: 'https://www.crosstalkrecords.com',
  pathname: '/product/6579971905/audio-technica-at-lp60x' } };
assert.deepEqual(guide.MODELS.map(model => model.id), ['6579971905', '1678247042', '1678248048']);
assert.ok(guide.MODELS.every(model => !model.path && model.domVerified === false));
assert.equal(guide.exactPath('/product/6579971905/audio-technica-at-lp60x', '6579971905'),
  '/product/6579971905/audio-technica-at-lp60x');
for (const bad of [
  '/product/1678248048/lp120', '/product/6579971905/lp60?foo=1',
  'https://other.example/product/6579971905/lp60', 'javascript:alert(1)'
]) assert.equal(guide.exactPath(bad, '6579971905'), null);
assert.equal(guide.titleMatches('Audio-Technica AT-LP60X Black', 'AT-LP60X'), true);
assert.equal(guide.titleMatches('Audio-Technica AT-LP60XBT Black', 'AT-LP60X'), false);
assert.equal(guide.titleMatches('Audio-Technica AT-LP60X-BT Black', 'AT-LP60X'), false);
assert.equal(guide.findTarget(), null, 'default configuration remains dormant');

const parent = new Element('main'), root = new Element('div'); parent.appendChild(root);
const mobileShell = new Element('div'), desktopShell = new Element('div');
mobileShell.hidden = true;
root.appendChild(mobileShell); root.appendChild(desktopShell);
const titles = [new Element('h2'), new Element('h2')];
titles.forEach(title => { title.textContent = 'Audio-Technica AT-LP60X Black'; });
const buttons = [new Element('button'), new Element('button')];
mobileShell.appendChild(titles[0]); mobileShell.appendChild(buttons[0]);
desktopShell.appendChild(titles[1]); desktopShell.appendChild(buttons[1]);
root.querySelectorAll = selector => selector === '.title h2' ? titles :
  selector === '.buyButton.itemButton[data-testid="item-add-to-basket-button"]' ? buttons : [];
global.document.querySelector = selector => selector === '#item' ? root : null;
const configured = { ...guide.MODELS[0], path: '/product/6579971905/audio-technica-at-lp60x',
  domVerified: true };
const target = guide.findTarget([configured]);
assert.equal(target.root, root);
assert.equal(target.titles.length, 2);
assert.equal(target.buttons.length, 2);
const mounted = guide.mountTarget(target);
assert.deepEqual(root.children, [mobileShell, desktopShell, mounted],
  'guide follows both native shells, never inside the hidden mobile shell');
assert.equal(mobileShell.children[1], buttons[0]);
assert.equal(desktopShell.children[1], buttons[1]);
assert.equal(mounted.children[1].textContent, 'AT-LP60X');
assert.equal(mounted.children[2].textContent, 'Our starter pick');
assert.equal(guide.buildGuide(guide.MODELS[1]).children.some(node => node.className === 'xt-at-pick'), false);
assert.equal(mounted.children.at(-1).href, 'https://www.audio-technica.com/en-au/at-lp60x');
assert.equal(mounted.children.some(node => /Add to basket|A\$\d/.test(node.textContent)), false);
assert.equal(guide.findTarget([{ ...configured, model: 'AT-LP60XBT' }]), null);
assert.equal(guide.findTarget([{ ...configured, domVerified: false }]), null);
root.querySelectorAll = selector => selector === '.title h2' ? titles : [buttons[0]];
assert.equal(guide.findTarget([configured]), null, 'missing native purchase control fails open');
mounted.remove();
assert.deepEqual(root.children, [mobileShell, desktopShell]);

global.document = { readyState: 'complete', createElement: tag => new Element(tag),
  head: new Element('head'), documentElement: new Element('html'), getElementById: () => null,
  querySelector: () => { throw Error('should not inspect DOM for unconfigured models'); } };
global.window = { location: { origin: 'https://www.crosstalkrecords.com', pathname: '/product/6579971905/lp60' },
  addEventListener() {} };
global.MutationObserver = class { observe() {} };
guide.start();
setImmediate(() => {
  assert.equal(window.CrosstalkATGuide.status().state, 'dormant');
  console.log('Audio-Technica product guide checks passed');
});
