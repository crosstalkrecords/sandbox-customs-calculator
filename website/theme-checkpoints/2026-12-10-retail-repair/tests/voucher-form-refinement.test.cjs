const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture(filename) {
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase();
      this.nodeType = 1;
      this.childNodes = [];
      this.dataset = {};
      this.style = {};
      this.attributes = new Map();
      this.listeners = new Map();
      this.classes = new Set();
      this.classList = { toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name) };
      this.textContent = '';
      this.value = '';
    }
    addEventListener(type, callback) { this.listeners.set(type, callback); }
    emit(type) { this.listeners.get(type)?.({ preventDefault() {} }); }
    setAttribute(name, value) { this.attributes.set(name, value); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    closest(selector) { return selector === 'label' ? this.label : null; }
    prepend(child) { this.childNodes.unshift(child); }
  }
  const fields = Object.fromEntries(['to', 'from', 'message', 'amount', 'code'].map(key => [key, new Element('input')]));
  fields.to.value = 'To ';
  fields.from.value = 'From ';
  fields.amount.value = '50';
  fields.to.setAttribute('aria-describedby', 'existing-help');
  const labels = {};
  for (const key of ['to', 'from']) {
    const label = new Element('label');
    label.childNodes = [{ nodeType: 3, textContent: key === 'to' ? 'To' : 'From' }, fields[key]];
    fields[key].label = label;
    labels[key] = label;
  }
  const outputs = Object.fromEntries(['to', 'from', 'message', 'amount', 'code'].map(key => [key, new Element('span')]));
  const form = new Element('form');
  const preview = new Element();
  const reverse = new Element('details');
  reverse.open = false;
  const print = new Element('button');
  const buy = new Element('a');
  const align = ['left', 'center', 'right'].map(value => {
    const button = new Element('button');
    button.dataset.messageAlign = value;
    return button;
  });
  const root = new Element('main');
  const selectors = new Map([
    ...Object.entries(fields).map(([key, field]) => [`#xt-${key}-input`, field]),
    ...Object.entries(outputs).map(([key, output]) => [key === 'code' ? '#xt-gift-code-preview' : `#xt-gift-${key}`, output]),
    ['#xt-gift-form', form], ['.preview', preview], ['.reverse', reverse], ['#xt-gift-print', print],
    ['a[href^="/product/1782705256/"]', buy]
  ]);
  root.querySelector = selector => selectors.get(selector) ?? null;
  root.querySelectorAll = selector => selector === '[data-message-align]' ? align : [];
  const window = new Element();
  window.print = () => {};
  const document = { getElementById: id => id === 'xt-gifts' ? root : null, createElement: tag => new Element(tag) };
  const source = fs.readFileSync(path.join(__dirname, filename), 'utf8');
  const start = source.indexOf('  function preview() {');
  const end = source.indexOf('  function purchase() {', start);
  assert.ok(start >= 0 && end > start);
  const context = vm.createContext({ document, window, productPath: '/product/1782705256/crosstalk-records-crosstalk-records-gift-voucher' });
  vm.runInContext(source.slice(start, end) + '\npreview();', context);
  return { fields, labels, outputs, form, reverse, align, window, buy, context };
}

test('labels clarify the field purpose without replacing controls or initial artwork', () => {
  const f = fixture('../after.js');
  assert.equal(f.labels.to.childNodes[0].textContent, 'Recipient text');
  assert.equal(f.labels.from.childNodes[0].textContent, 'Sender text');
  assert.equal(f.labels.to.childNodes[1], f.fields.to);
  assert.equal(f.labels.from.childNodes[1], f.fields.from);
  assert.equal(f.outputs.to.textContent, 'To');
  assert.equal(f.outputs.from.textContent, 'From');
  assert.equal(f.fields.to.getAttribute('aria-describedby'), 'existing-help xt-gift-editor-help');
  assert.equal(f.form.childNodes.length, 1);
  vm.runInContext('preview();', f.context);
  assert.equal(f.form.childNodes.length, 1, 're-entry must not duplicate the helper');
});

test('custom text and deletion remain explicit, including when printing reveals preview descendants', () => {
  const f = fixture('../after.js');
  f.fields.to.value = 'For Eliza';
  f.fields.to.emit('input');
  assert.equal(f.outputs.to.textContent, 'For Eliza');
  f.fields.to.value = '';
  f.fields.from.value = '';
  f.fields.from.emit('input');
  f.window.emit('beforeprint');
  assert.equal(f.outputs.to.textContent, '');
  assert.equal(f.outputs.from.textContent, '');
  assert.equal(f.outputs.to.classes.has('empty'), true);
  assert.equal(f.outputs.from.classes.has('empty'), true);
  assert.equal(f.reverse.open, true);
  f.window.emit('afterprint');
  assert.equal(f.reverse.open, false);
});

test('the prior handler retained deleted labels as hidden text; amount and alignment still respond', () => {
  const old = fixture('../before.js');
  old.fields.to.value = '';
  old.fields.to.emit('input');
  assert.equal(old.outputs.to.textContent, 'To', 'baseline demonstrates the print-visible fallback');
  const f = fixture('../after.js');
  f.fields.amount.value = '100';
  f.fields.amount.emit('change');
  assert.equal(f.outputs.amount.textContent, 'A$100');
  assert.equal(f.buy.textContent, 'Buy A$100 gift card');
  assert.match(f.buy.href, /#gift-100$/);
  f.align[0].emit('click');
  assert.equal(f.outputs.to.style.textAlign, 'left');
  assert.equal(f.outputs.from.style.textAlign, 'left');
  assert.equal(f.outputs.message.style.textAlign, 'left');
});
