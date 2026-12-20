const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createServer } = require('../dev-server.cjs');

test('ontwikkelserver levert assets en ESPHome-compatibele events zonder schrijf-API', async (t) => {
  const server = createServer({ interval: 20 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${base}/0.js`)).status, 200);
  assert.equal((await fetch(`${base}/0.css`)).status, 200);
  assert.equal((await fetch(`${base}/switch/test/turn_on`, { method: 'POST' })).status, 405);
  const event = await new Promise((resolve, reject) => {
    const request = http.get(`${base}/events`, (response) => {
      assert.match(response.headers['content-type'], /^text\/event-stream/);
      response.once('data', (data) => {
        request.destroy();
        resolve(data.toString());
      });
    });
    request.on('error', reject);
  });
  assert.match(event, /^event: state\ndata: /);
  const payload = JSON.parse(event.split('\n')[1].slice(6));
  assert.equal(payload.id, 'text_sensor/Koppelcode (OpenQuatt)');
  assert.equal(payload.state, payload.value);
});
