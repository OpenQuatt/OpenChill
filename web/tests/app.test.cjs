const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM } = require('jsdom');
const jsQR = require('jsqr');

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
  dom.window.TextEncoder = TextEncoder;
  dom.window.EventSource = class {
    constructor(url) { this.url = url; this.listeners = {}; streams.push(this); }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    emit(type, data) { this.listeners[type]?.({ data }); }
    close() { this.closed = true; }
  };
  dom.window.eval(script);
  return { dom, window: dom.window, document: dom.window.document, streams, timers };
}

function decodeQr(svg) {
  const size = Number(svg.getAttribute('viewBox').split(' ')[2]);
  const scale = 5;
  const width = size * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (const rect of svg.querySelectorAll('rect')) {
    const x = Number(rect.getAttribute('x')) * scale;
    const y = Number(rect.getAttribute('y')) * scale;
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        const offset = ((y + dy) * width + x + dx) * 4;
        pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = 0;
      }
    }
  }
  return jsQR(pixels, width, width)?.data;
}

test('eerste laadpopup wacht op beide geldige waarden en accepteert een lege code en false', () => {
  const { dom, document, streams, timers } = setup({ fakeTimers: true });
  const popup = document.querySelector('#initial-loading');
  const content = document.querySelector('#app-content');
  const stream = streams[0];
  assert.equal(popup.hidden, false);
  assert.equal(document.activeElement, popup);
  assert.equal(content.hasAttribute('inert'), true);
  assert.equal(content.getAttribute('aria-busy'), 'true');
  stream.emit('open');
  stream.emit('state', JSON.stringify({ id: 'switch/Usage statistics', value: false }));
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: null }));
  assert.equal(popup.hidden, false);
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '' }));
  assert.equal(popup.hidden, true);
  assert.equal(content.hasAttribute('inert'), false);
  assert.equal(content.hasAttribute('aria-busy'), false);
  assert.equal(document.activeElement, document.querySelector('#overview-tab'));
  assert.equal(document.querySelector('#pairing-code').textContent, 'Onbekend');
  assert.equal(document.querySelector('#usage-status').textContent, 'Uit');
  assert.equal([...timers.values()].some((timer) => timer.delay === 15000), false);
  stream.emit('error');
  stream.emit('open');
  assert.equal(popup.hidden, true);
  dom.window.close();
});

test('eerste laadpopup telt alleen waarden van de huidige verbinding', () => {
  const { dom, document, streams } = setup({ fakeTimers: true });
  const stream = streams[0];
  const popup = document.querySelector('#initial-loading');
  stream.emit('open');
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '1234' }));
  stream.emit('error');
  stream.emit('open');
  stream.emit('state', JSON.stringify({ id: 'switch/Usage statistics', value: false }));
  assert.equal(popup.hidden, false);
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '5678' }));
  assert.equal(popup.hidden, true);
  assert.equal(document.querySelector('#pairing-code').textContent, '5678');
  dom.window.close();
});

test('eerste laadpopup sluit na 15 seconden ook zonder verbinding en late waarden blijven werken', () => {
  const { dom, document, streams, timers } = setup({ fakeTimers: true });
  const popup = document.querySelector('#initial-loading');
  streams[0].emit('error');
  const timeout = [...timers.values()].find((timer) => timer.delay === 15000);
  assert.ok(timeout);
  timeout.fn();
  assert.equal(popup.hidden, true);
  assert.equal(document.querySelector('#app-content').hasAttribute('inert'), false);
  assert.match(document.querySelector('#connection').textContent, /Opnieuw verbinden/);
  assert.equal(document.querySelector('#pairing-code').textContent, 'Onbekend');
  assert.equal(document.querySelector('#usage-status').textContent, 'Onbekend');
  streams[0].emit('open');
  streams[0].emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '1234' }));
  streams[0].emit('state', JSON.stringify({ id: 'switch/Usage statistics', value: true }));
  assert.equal(popup.hidden, true);
  assert.equal(document.querySelector('#pairing-code').textContent, '1234');
  assert.equal(document.querySelector('#usage-status').textContent, 'Aan');
  dom.window.close();
});

test('laadpopup verschijnt niet opnieuw na terugkeer uit de standaardinterface', () => {
  const { dom, document, streams } = setup({ fakeTimers: true });
  const stream = streams[0];
  stream.emit('open');
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '1234' }));
  stream.emit('state', JSON.stringify({ id: 'switch/Usage statistics', value: true }));
  const button = document.querySelector('#surface');
  button.click();
  button.click();
  assert.equal(stream.closed, true);
  assert.equal(streams.length, 2);
  assert.equal(document.querySelector('#initial-loading').hidden, true);
  assert.equal(document.querySelector('#app-content').hasAttribute('inert'), false);
  stream.emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: 'verouderd' }));
  assert.equal(document.querySelector('#pairing-code').textContent, 'Onbekend');
  dom.window.close();
});

test('QR-code bevat de exacte koppelcode en volgt wijzigingen en verbindingsstatus', () => {
  const { dom, document, streams } = setup();
  const stream = streams[0];
  const qr = document.querySelector('#pairing-qr');
  const send = (value) => stream.emit('state', JSON.stringify({
    id: 'text_sensor/Koppelcode (OpenQuatt)', value,
  }));
  assert.equal(qr.hasAttribute('hidden'), true);
  stream.emit('open');
  send('1989-RXS3-Q4W0-9DJM');
  assert.equal(qr.hasAttribute('hidden'), false);
  assert.equal(decodeQr(qr), '1989-RXS3-Q4W0-9DJM');
  send(' code-é ');
  assert.equal(decodeQr(qr), ' code-é ');
  send(' ');
  assert.equal(qr.hasAttribute('hidden'), true);
  assert.equal(qr.childElementCount, 0);
  send('1234');
  stream.emit('error');
  assert.equal(qr.hasAttribute('hidden'), true);
  assert.equal(qr.childElementCount, 0);
  stream.emit('open');
  send('5678');
  assert.equal(decodeQr(qr), '5678');
  document.querySelector('#surface').click();
  assert.equal(qr.hasAttribute('hidden'), true);
  dom.window.close();
});

test('bij een te lange koppelcode blijft de tekst zichtbaar en wordt een QR-fout getoond', () => {
  const { dom, document, streams, window } = setup();
  window.console.error = () => {};
  const value = 'A'.repeat(4000);
  streams[0].emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value }));
  assert.equal(document.querySelector('#pairing-code').textContent, value);
  assert.equal(document.querySelector('#pairing-qr').hasAttribute('hidden'), true);
  assert.equal(document.querySelector('#pairing-qr-error').hidden, false);
  streams[0].emit('state', JSON.stringify({ id: 'text_sensor/Koppelcode (OpenQuatt)', value: '1234' }));
  assert.equal(document.querySelector('#pairing-qr-error').hidden, true);
  assert.equal(decodeQr(document.querySelector('#pairing-qr')), '1234');
  dom.window.close();
});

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
  assert.equal(document.querySelector('#pairing-qr').hasAttribute('hidden'), true);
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
  assert.equal(document.querySelector('#tabs').hidden, false);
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

test('tabs openen op overzicht en ondersteunen toetsenbord en standaardinterface', () => {
  const { dom, document, window } = setup();
  const overview = document.querySelector('#overview-tab');
  const settings = document.querySelector('#settings-tab');
  assert.equal(document.querySelector('#overview-panel').hidden, false);
  assert.equal(document.querySelector('#settings-panel').hidden, true);
  overview.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight' }));
  assert.equal(document.activeElement, settings);
  assert.equal(settings.getAttribute('aria-selected'), 'true');
  assert.match(settings.textContent, /Instellingen/);
  assert.equal(document.querySelector('#overview-panel').hidden, true);
  assert.equal(document.querySelector('#settings-panel').hidden, false);
  assert.match(document.querySelector('#settings-panel').textContent, /Delen staat standaard uit/);
  const example = JSON.parse(document.querySelector('.sharing-example pre').textContent);
  assert.deepEqual(Object.keys(example).sort(), [
    'esp_internal_temp_c', 'firmware_version', 'hardware_revision', 'hardware_serial', 'heap_free_b',
    'heap_largest_block_b', 'heap_min_free_b', 'installation_id', 'loop_time_ms', 'message_id',
    'psram_free_b', 'reset_reason', 'timestamp_s', 'uptime_s', 'wifi_rssi_dbm',
  ]);
  overview.click();
  document.querySelector('#surface').click();
  assert.equal(document.querySelector('#tabs').hidden, true);
  document.querySelector('#surface').click();
  assert.equal(document.querySelector('#tabs').hidden, false);
  assert.equal(document.querySelector('#overview-panel').hidden, false);
  dom.window.close();
});

test('statistiekenschakelaar volgt ESPHome en wacht op bevestiging', async () => {
  const { dom, document, streams, window } = setup();
  const requests = [];
  window.fetch = async (...args) => { requests.push(args); return { ok: true }; };
  const stream = streams[0];
  const button = document.querySelector('#usage-switch');
  const status = document.querySelector('#usage-status');
  const send = (value) => stream.emit('state', JSON.stringify({ id: 'switch/Usage statistics', value }));
  assert.equal(button.disabled, true);
  stream.emit('open');
  send(false);
  assert.equal(button.disabled, false);
  assert.equal(status.textContent, 'Uit');
  button.click();
  assert.equal(requests[0][0], '/switch/Usage%20statistics/turn_on');
  assert.equal(requests[0][1].method, 'POST');
  assert.equal(button.disabled, true);
  assert.equal(button.getAttribute('aria-checked'), 'false');
  await Promise.resolve();
  assert.equal(button.disabled, true);
  send(true);
  assert.equal(button.disabled, false);
  assert.equal(button.getAttribute('aria-checked'), 'true');
  assert.equal(status.textContent, 'Aan');
  button.click();
  assert.equal(requests[1][0], '/switch/Usage%20statistics/turn_off');
  send(false);
  stream.emit('error');
  assert.equal(button.disabled, true);
  assert.equal(status.textContent, 'Onbekend');
  stream.emit('open');
  send(true);
  assert.equal(status.textContent, 'Aan');
  dom.window.close();
});

test('schakelfout en ontbrekende bevestiging zijn zichtbaar en herstellen veilig', async () => {
  const { dom, document, streams, timers, window } = setup({ fakeTimers: true });
  const button = document.querySelector('#usage-switch');
  const error = document.querySelector('#usage-error');
  window.console.error = () => {};
  const send = (stream, value) => stream.emit('state', JSON.stringify({ id: 'switch/Usage statistics', value }));
  streams[0].emit('open');
  send(streams[0], false);
  window.fetch = async () => ({ ok: false, status: 500 });
  button.click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(error.hidden, false);
  assert.match(error.textContent, /niet worden bijgewerkt/);
  assert.equal(button.disabled, true);
  assert.equal(streams.length, 2);
  streams[1].emit('open');
  send(streams[1], false);
  assert.equal(button.disabled, false);
  window.fetch = async () => ({ ok: true });
  button.click();
  assert.equal(error.hidden, true);
  const timeout = [...timers.values()].find((timer) => timer.delay === 10000);
  assert.ok(timeout);
  timeout.fn();
  assert.match(error.textContent, /niet bevestigd/);
  assert.equal(button.disabled, true);
  assert.equal(streams.length, 3);
  streams[2].emit('open');
  send(streams[2], true);
  assert.equal(button.getAttribute('aria-checked'), 'true');
  assert.equal(button.disabled, false);
  dom.window.close();
});
