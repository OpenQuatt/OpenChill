const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { readFile } = require('node:fs');
const { join } = require('node:path');

const CONTROL_PATH = '/__openchill_dev';
const HOST = '127.0.0.1';
const PORT = 4173;

const files = {
  '/': ['dev.html', 'text/html; charset=utf-8'],
  '/0.js': ['dist/openchill.js', 'text/javascript; charset=utf-8'],
  '/0.css': ['dist/openchill.css', 'text/css; charset=utf-8'],
};

function createServer({ interval = 5000, value = '1234-ABCD-5678-EFGH', controlToken } = {}) {
  const eventStreams = new Set();
  let usageStatistics = true;
  let usageConfirmed = false;
  const usageEvent = () => `event: state\ndata: ${JSON.stringify({
    id: 'switch/Usage statistics', state: usageStatistics ? 'ON' : 'OFF', value: usageStatistics,
  })}\n\n`;
  const server = http.createServer((request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (controlToken && path === CONTROL_PATH) {
      if (request.headers.origin || request.headers['sec-fetch-site']) {
        response.writeHead(403).end();
      } else if (request.method === 'GET') {
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          .end(JSON.stringify({ workspace: __dirname, token: controlToken }));
      } else if (request.method === 'POST' && request.headers['x-openchill-dev-token'] === controlToken) {
        response.writeHead(202, { Connection: 'close' }).end(() => {
          server.close();
          for (const stream of eventStreams) stream.end();
          server.closeIdleConnections();
        });
      } else {
        response.writeHead(403).end();
      }
      return;
    }
    if (request.method === 'POST' && (path === '/switch/Usage%20statistics/turn_on' || path === '/switch/Usage%20statistics/turn_off')) {
      usageStatistics = path.endsWith('/turn_on');
      for (const stream of eventStreams) stream.write(usageEvent());
      response.writeHead(200).end();
      return;
    }
    if (path === '/openchill-usage-confirmation') {
      if (request.method === 'GET') {
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          .end(JSON.stringify({ confirmed: usageConfirmed }));
      } else if (request.method === 'POST') {
        usageConfirmed = true;
        response.writeHead(200).end();
      } else {
        response.writeHead(405, { Allow: 'GET, POST' }).end();
      }
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    if (path === '/events' && request.method === 'GET') {
      response.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      eventStreams.add(response);
      response.write(usageEvent());
      const send = () => response.write(`event: state\ndata: ${JSON.stringify({
        id: 'text_sensor/Koppelcode (OpenQuatt)', state: value, value,
      })}\n\n`);
      send();
      const timer = setInterval(send, interval);
      response.on('close', () => {
        clearInterval(timer);
        eventStreams.delete(response);
      });
      return;
    }
    const file = Object.hasOwn(files, path) && files[path];
    if (!file) {
      response.writeHead(404).end('Niet gevonden');
      return;
    }
    readFile(join(__dirname, file[0]), (error, contents) => {
      if (error) {
        console.error(`Kan ${file[0]} niet lezen:`, error);
        response.writeHead(500).end('Bestand niet beschikbaar');
        return;
      }
      response.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : contents);
    });
  });
  return server;
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, HOST);
  });
}

async function replacePreviousServer(port) {
  const url = `http://${HOST}:${port}${CONTROL_PATH}`;
  let identity;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    identity = await response.json();
  } catch (error) {
    throw new Error(`Poort ${port} is bezet; de eerdere OpenChill-ontwikkelserver is niet bereikbaar.`, { cause: error });
  }
  if (identity?.workspace !== __dirname || typeof identity.token !== 'string' || !identity.token) {
    throw new Error(`Poort ${port} is bezet door een andere server; deze wordt niet gestopt.`);
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'x-openchill-dev-token': identity.token },
    signal: AbortSignal.timeout(2000),
  });
  if (response.status !== 202) throw new Error(`Eerdere ontwikkelserver kon niet worden gestopt (HTTP ${response.status}).`);
}

async function startServer({ port = PORT } = {}) {
  const server = createServer({ controlToken: randomBytes(32).toString('hex') });
  try {
    await listen(server, port);
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    await replacePreviousServer(port);
    for (let attempt = 0; ; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      try {
        await listen(server, port);
        break;
      } catch (retryError) {
        if (retryError.code !== 'EADDRINUSE' || attempt >= 29) throw retryError;
      }
    }
  }
  return server;
}

if (require.main === module) {
  startServer().then(() => {
    console.log('OpenChill met voorbeelddata: http://127.0.0.1:4173/');
  }).catch((error) => {
    console.error('Ontwikkelserver kon niet worden gestart:', error.message);
    process.exitCode = 1;
  });
}
module.exports = { createServer, startServer };
