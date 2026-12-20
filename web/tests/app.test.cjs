const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM } = require('jsdom');

const script = readFileSync(join(__dirname, '../dist/openchill.js'), 'utf8');

function setup({ fakeTimers = false } = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body><esp-app></esp-app></body></html>', {
    url: 'http://localhost/', runScripts: 'outside-only',
  });
  const streams = [];
  const timers = new Map();
  if (fakeTimers) {
    let timerId = 0;
    dom.window.setTimeout = (fn, delay) => {
      timers.set(++timerId, { fn, delay });
      return timerId;
    };
    dom.window.clearTimeout = (id) => timers.delete(id);
  }
  dom.window.matchMedia = () => ({ matches: false });
  dom.window.EventSource = class {
    constructor(url) { this.url = url; this.listeners = {}; streams.push(this); }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    emit(type, data) { this.listeners[type]?.({ data }); }
    close() { this.closed = true; }
  };
  dom.window.eval(script);
  return { dom, window: dom.window, document: dom.window.document, streams, timers };
}

test('toont uitsluitend de gekozen sensor en wist verouderde waarden bij verbreken en herverbinden', () => {
  const { dom, document, streams } = setup();
  const stream = streams[0];
  const code = document.querySelector('#pairing-code');
  assert.equal(stream.url, '/events');
  assert.equal(code.textContent, 'Onbekend');
  stream.emit('open');
  assert.equal(document.querySelector('#connection').textContent, 'Verbonden');
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Andere sensor', value: 'niet tonen' }));
  assert.equal(code.textContent, 'Onbekend');
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', state: '<b>test</b>', value: '<b>test</b>' }));
  assert.equal(code.textContent, '<b>test</b>');
  assert.equal(code.querySelector('b'), null);
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '' }));
  assert.equal(code.textContent, 'Onbekend');
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '1234' }));
  stream.emit('error');
  assert.equal(code.textContent, 'Onbekend');
  assert.match(document.querySelector('#connection').textContent, /Opnieuw verbinden/);
  stream.emit('open');
  assert.equal(code.textContent, 'Onbekend');
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '5678' }));
  assert.equal(code.textContent, '5678');
  dom.window.close();
});

test('een stille eventstream wordt gesloten en opnieuw geopend', () => {
  const { dom, document, streams, timers } = setup({ fakeTimers: true });
  streams[0].emit('open');
  streams[0].emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '1234' }));
  const watchdog = [...timers.values()].find((timer) => timer.delay === 45000);
  assert.ok(watchdog);
  watchdog.fn();
  assert.equal(streams[0].closed, true);
  assert.equal(document.querySelector('#pairing-code').textContent, 'Onbekend');
  assert.match(document.querySelector('#connection').textContent, /Geen antwoord/);
  const retry = [...timers.values()].find((timer) => timer.delay === 1000);
  assert.ok(retry);
  retry.fn();
  assert.equal(streams.length, 2);
  dom.window.close();
});

test('thema wordt bewaard en fout bij laden fallback is zichtbaar en opnieuw te proberen', async () => {
  const { dom, document, window, streams } = setup();
  document.querySelector('#theme').click();
  assert.equal(document.documentElement.dataset.openchillTheme, 'dark');
  assert.equal(window.localStorage.getItem('openchill-theme'), 'dark');
  document.querySelector('#surface').click();
  assert.equal(streams[0].closed, true);
  assert.match(document.querySelector('script[src^="https:"]').src, /oi\.esphome\.io/);
  document.querySelector('script[src^="https:"]').onerror();
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(document.querySelector('#fallback-error').textContent, /internetverbinding/);
  assert.equal(document.querySelector('#fallback-error').hidden, false);
  assert.equal(streams.length, 2);
  dom.window.close();
});

test('terugschakelen tijdens laden voorkomt dubbele native interfaces', async () => {
  const { dom, document, window, streams } = setup();
  const button = document.querySelector('#surface');
  button.click();
  const scriptElement = document.querySelector('script[src^="https:"]');
  button.click();
  button.click();
  window.customElements.define('esp-app', class extends window.HTMLElement {});
  scriptElement.onload();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(document.querySelectorAll('#native esp-app').length, 1);
  button.click();
  assert.equal(document.querySelectorAll('#native esp-app').length, 0);
  assert.equal(document.querySelector('#dashboard').hidden, false);
  assert.equal(streams.length, 3);
  dom.window.close();
});
