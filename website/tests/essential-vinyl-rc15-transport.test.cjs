const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const sourcePath = process.env.CROSSTALK_ESSENTIALS_SOURCE ||
  path.join(__dirname, '..', 'essential-vinyl-v0.2.4-rc15.js');
const source = fs.readFileSync(sourcePath, 'utf8');

// Execute the complete production module. Only the network and clock are
// controlled: headers arrive immediately, while the JSON body remains pending.
function harness() {
  const timers = new Map();
  const parent = new AbortController();
  const parentListeners = new Set();
  let nextTimer = 0, clearCount = 0, requestSignal, completeBody;
  let markBodyStarted;
  const bodyStarted = new Promise(resolve => { markBodyStarted = resolve; });
  const parentSignal = {
    get aborted() { return parent.signal.aborted; },
    addEventListener(type, callback, options) {
      if (type === 'abort') parentListeners.add(callback);
      parent.signal.addEventListener(type, callback, options);
    },
    removeEventListener(type, callback) {
      if (type === 'abort') parentListeners.delete(callback);
      parent.signal.removeEventListener(type, callback);
    }
  };
  const sandbox = {
    module: { exports: {} }, URL, AbortController,
    window: { location: { origin: 'https://www.crosstalkrecords.com' } },
    setTimeout(callback, milliseconds) {
      const id = ++nextTimer;
      timers.set(id, { callback, milliseconds });
      return id;
    },
    clearTimeout(id) { clearCount++; timers.delete(id); },
    async fetch(_url, options) {
      requestSignal = options.signal;
      return {
        ok: true,
        json() {
          markBodyStarted();
          return new Promise((resolve, reject) => {
            const onAbort = () => reject(requestSignal.reason);
            requestSignal.addEventListener('abort', onAbort, { once: true });
            completeBody = value => {
              requestSignal.removeEventListener('abort', onAbort);
              resolve(value);
            };
          });
        }
      };
    }
  };
  vm.runInNewContext(source, sandbox, { filename: sourcePath });
  return {
    api: sandbox.module.exports, parent, parentSignal, bodyStarted, timers,
    parentListeners,
    get requestSignal() { return requestSignal; },
    get clearCount() { return clearCount; },
    completeBody(value) { completeBody(value); },
    fireDeadline() {
      const [id, timer] = [...timers][0];
      timers.delete(id); // Native timers stop being pending before firing.
      timer.callback();
    }
  };
}

test('the stock request deadline covers JSON consumption and cleans up', async t => {
  await t.test('a delayed response body is aborted at the 12-second deadline', async t => {
    const h = harness();
    const request = h.api.transport({ signal: h.parentSignal });
    request.catch(() => {});
    t.after(async () => { h.completeBody({}); await request.catch(() => {}); });
    await h.bodyStarted;
    assert.equal(h.timers.size, 1, 'headers must not clear the body-read deadline');
    assert.equal([...h.timers.values()][0].milliseconds, 12000);
    assert.equal(h.parentListeners.size, 1);
    h.fireDeadline();
    await assert.rejects(request, { name: 'AbortError' });
    assert.equal(h.requestSignal.aborted, true);
    assert.equal(h.timers.size, 0);
    assert.equal(h.parentListeners.size, 0);
    assert.equal(h.clearCount, 1);
  });

  await t.test('successful body parsing releases the timer and abort relay', async t => {
    const h = harness();
    const request = h.api.transport({ signal: h.parentSignal });
    t.after(async () => { h.completeBody({}); await request.catch(() => {}); });
    await h.bodyStarted;
    assert.equal(h.timers.size, 1);
    const payload = { data: { items: [{ id: '33388397' }] } };
    h.completeBody(payload);
    assert.deepEqual(await request, payload);
    assert.equal(h.timers.size, 0);
    assert.equal(h.parentListeners.size, 0);
    assert.equal(h.clearCount, 1);
    h.parent.abort();
    assert.equal(h.requestSignal.aborted, false, 'completed requests detach their parent relay');
  });

  await t.test('route cancellation interrupts a pending body and releases the timer', async t => {
    const h = harness();
    const request = h.api.transport({ signal: h.parentSignal });
    request.catch(() => {});
    t.after(async () => { h.completeBody({}); await request.catch(() => {}); });
    await h.bodyStarted;
    assert.equal(h.timers.size, 1);
    h.parent.abort();
    await assert.rejects(request, { name: 'AbortError' });
    assert.equal(h.requestSignal.aborted, true);
    assert.equal(h.timers.size, 0);
    assert.equal(h.parentListeners.size, 0);
    assert.equal(h.clearCount, 1);
  });
});
