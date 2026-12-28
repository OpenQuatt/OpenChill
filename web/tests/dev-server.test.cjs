const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createServer, startServer } = require('../dev-server.cjs');

test('ontwikkelserver simuleert statistiekenschakelaar en eenmalige bevestiging', async (t) => {
  const server = createServer({ interval: 20 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${base}/0.js`)).status, 200);
  assert.equal((await fetch(`${base}/0.css`)).status, 200);
  assert.equal((await fetch(`${base}/switch/test/turn_on`, { method: 'POST' })).status, 405);
  const readEvent = () => new Promise((resolve, reject) => {
    const request = http.get(`${base}/events`, (response) => {
      assert.match(response.headers['content-type'], /^text\/event-stream/);
      response.once('data', (data) => {
        request.destroy();
        resolve(data.toString());
      });
    });
    request.on('error', reject);
  });
  const pairing = await new Promise((resolve, reject) => {
    const request = http.get(`${base}/events`, (response) => {
      let events = '';
      response.on('data', (data) => {
        events += data.toString();
        if (!events.includes('text_sensor/Koppelcode (OpenQuatt)')) return;
        request.destroy();
        resolve(events);
      });
    });
    request.on('error', reject);
  });
  assert.match(pairing, /text_sensor\/Koppelcode \(OpenQuatt\)/);
  let event = await readEvent();
  let payload = JSON.parse(event.split('\n')[1].slice(6));
  assert.equal(payload.id, 'switch/Usage statistics');
  assert.equal(payload.value, true);
  assert.deepEqual(await (await fetch(`${base}/openchill-usage-confirmation`)).json(), { confirmed: false });
  assert.equal((await fetch(`${base}/openchill-usage-confirmation`, { method: 'POST' })).status, 200);
  assert.deepEqual(await (await fetch(`${base}/openchill-usage-confirmation`)).json(), { confirmed: true });
  assert.equal((await fetch(`${base}/switch/Usage%20statistics/turn_off`, { method: 'POST' })).status, 200);
  event = await readEvent();
  payload = JSON.parse(event.split('\n')[1].slice(6));
  assert.equal(payload.value, false);
  assert.equal((await fetch(`${base}/switch/Usage%20statistics/turn_on`, { method: 'POST' })).status, 200);
  event = await readEvent();
  payload = JSON.parse(event.split('\n')[1].slice(6));
  assert.equal(payload.value, true);
});

test('een nieuwe ontwikkelserver vervangt de vorige, ook met een open eventstream', async (t) => {
  const first = await startServer({ port: 0 });
  t.after(() => first.close());
  const port = first.address().port;
  const base = `http://127.0.0.1:${port}`;
  const firstClosed = new Promise((resolve) => first.once('close', resolve));
  const eventRequest = http.get(`${base}/events`);
  t.after(() => eventRequest.destroy());
  await new Promise((resolve, reject) => {
    eventRequest.once('response', (response) => response.once('data', resolve));
    eventRequest.once('error', reject);
  });
  assert.equal((await fetch(`${base}/__openchill_dev`, { headers: { Origin: 'http://example.test' } })).status, 403);
  assert.equal((await fetch(`${base}/__openchill_dev`, {
    method: 'POST', headers: { 'x-openchill-dev-token': 'invalid' },
  })).status, 403);
  const second = await startServer({ port });
  t.after(() => second.close());
  await firstClosed;
  assert.equal((await fetch(`${base}/0.js`)).status, 200);
});

test('een andere server op dezelfde poort wordt niet gestopt', async (t) => {
  const other = http.createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ workspace: 'andere werkmap', token: 'test' }));
  });
  await new Promise((resolve) => other.listen(0, '127.0.0.1', resolve));
  t.after(() => other.close());
  const port = other.address().port;
  await assert.rejects(startServer({ port }), /andere server/);
  assert.equal((await fetch(`http://127.0.0.1:${port}/`)).status, 200);
});
