#!/usr/bin/env node
// site/ 를 로컬에서 보여 준다. PORT 와 HOST 로 바꿀 수 있다.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

const siteRoot = path.resolve(import.meta.dirname, '../site');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
};

/** 영상은 원하는 시각으로 옮길 때 파일의 일부만 요청한다 */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return { start, end, valid: start <= end && start < size };
}

const plain = (response, status, text) => {
  response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  response.end(text);
};

/** base 를 주면 GitHub Pages 처럼 하위 경로에서 보여 준다 */
export function createSiteServer({ base = '/' } = {}) {
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      if (!pathname.startsWith(base)) return plain(response, 404, 'Not found');
      let file = path.resolve(siteRoot, `./${pathname.slice(base.length)}`);
      if (file !== siteRoot && !file.startsWith(siteRoot + path.sep)) return plain(response, 403, 'Forbidden');

      let info = await stat(file).catch(() => null);
      if (info?.isDirectory()) {
        if (!pathname.endsWith('/')) {
          response.writeHead(302, { location: `${url.pathname}/${url.search}` });
          return response.end();
        }
        file = path.join(file, 'index.html');
        info = await stat(file).catch(() => null);
      }
      if (!info?.isFile()) return plain(response, 404, 'Not found');

      const headers = {
        'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        'content-length': info.size,
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      };
      const range = request.method === 'GET' ? parseRange(request.headers.range, info.size) : null;
      if (range && !range.valid) {
        response.writeHead(416, { 'content-range': `bytes */${info.size}` });
        return response.end();
      }
      if (range) {
        headers['content-length'] = range.end - range.start + 1;
        headers['content-range'] = `bytes ${range.start}-${range.end}/${info.size}`;
      }
      response.writeHead(range ? 206 : 200, headers);
      if (request.method === 'HEAD') return response.end();
      return createReadStream(file, range ? { start: range.start, end: range.end } : {})
        .on('error', () => response.destroy())
        .pipe(response);
    } catch {
      return plain(response, 400, 'Bad request');
    }
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 4173);
  const host = process.env.HOST || '127.0.0.1';
  createSiteServer().listen(port, host, () => {
    const shown = host === '0.0.0.0' ? '127.0.0.1' : host;
    console.log(`CarrotPilot HMI: http://${shown}:${port}/apps/gallery/  ·  /apps/simulator/`);
  });
}
