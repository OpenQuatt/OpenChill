const http = require('node:http');
const { readFile } = require('node:fs');
const { join } = require('node:path');

const files = {
  '/': ['dev.html', 'text/html; charset=utf-8'],
  '/0.js': ['dist/openchill.js', 'text/javascript; charset=utf-8'],
  '/0.css': ['dist/openchill.css', 'text/css; charset=utf-8'],
};

function createServer({ interval = 5000, value = '1234-ABCD-5678-EFGH' } = {}) {
  return http.createServer((request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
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
      const send = () => response.write(`event: state\ndata: ${JSON.stringify({
        id: 'text_sensor/Koppelcode (OpenQuatt)', state: value, value,
      })}\n\n`);
      send();
      const timer = setInterval(send, interval);
      response.on('close', () => clearInterval(timer));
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
}

if (require.main === module) {
  createServer().listen(4173, '127.0.0.1', () => {
    console.log('OpenChill met voorbeelddata: http://127.0.0.1:4173/');
  });
}
module.exports = { createServer };
