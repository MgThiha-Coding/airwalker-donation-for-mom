import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { languages } from '../src/memorial.mjs';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const missing = await readFile(resolve(directory, '404.html'));
const routes = languages.flatMap(language => [language, language.fitness]);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const host = '127.0.0.1';
const preferredPort = 5173;
let port = preferredPort;

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, `http://${host}`).pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }

  const cleanPath = pathname.replace(/\/$/, '') || '/';
  const route = routes.find(({ path }) => path === cleanPath);
  const file = resolve(directory, route?.file ?? `.${pathname}`);
  const location = relative(directory, file);
  const sendMissing = () => response.writeHead(404, { 'Content-Type': contentTypes['.html'] }).end(missing);
  if (location === '..' || location.startsWith(`..${sep}`) || isAbsolute(location)) {
    sendMissing();
    return;
  }

  try {
    const body = await readFile(file);
    const type = contentTypes[extname(file).toLowerCase()] ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type }).end(body);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) {
      sendMissing();
      return;
    }
    response.writeHead(500).end();
    console.error(error);
  }
});

server.on('listening', () => {
  console.log(`Memorial preview: http://${host}:${server.address().port}`);
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE' && port === preferredPort) {
    console.log(`Port ${preferredPort} is in use. Starting the preview on an available port.`);
    port = 0;
    server.listen(port, host);
    return;
  }

  console.error(`Unable to start the memorial preview: ${error.message}`);
  process.exitCode = 1;
});

server.listen(port, host);
