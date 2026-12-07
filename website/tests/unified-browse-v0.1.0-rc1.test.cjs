const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync(require('node:path').join(__dirname,
  '../unified-browse-v0.1.0-rc1.css'), 'utf8');

test('the candidate never hides platform content or changes purchase controls', () => {
  assert.doesNotMatch(css, /display\s*:\s*none\s*!important/i);
  assert.doesNotMatch(css, /(?:@import|url\s*\(|#checkout|#basket|#payment)/i);
  assert.doesNotMatch(css, /position\s*:\s*fixed/i);
});

test('the candidate scopes all full-page treatment and leaves the homepage shelf out', () => {
  assert.match(css, /body \[data-xt-vinyl-browser\]/);
  assert.match(css, /body #xt-essentials-page-root \.xt-essentials\.xt-essentials-page/);
  assert.match(css, /body #searchResults\.xt-native-search-presenter/);
  assert.doesNotMatch(css, /#article\.homepage/);
});

test('grid and list retain distinct responsive layouts', () => {
  assert.match(css, /repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 590px\)/);
  assert.match(css, /repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.xt-grid\.xt-list/);
  assert.match(css, /\.xt-essentials-list-view/);
  assert.match(css, /\.xt-native-search-cards\.is-list/);
  assert.match(css, /grid-auto-flow: row !important/);
  let depth = 0;
  for (const char of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (char === '{') depth++;
    if (char === '}') depth--;
    assert.ok(depth >= 0, 'unexpected closing brace');
  }
  assert.equal(depth, 0, 'unclosed rule');
});
