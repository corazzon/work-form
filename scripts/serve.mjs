import { createServer } from 'node:http';
import { readFile, stat, realpath } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const root = await realpath(resolve(process.argv[2] || '.'));
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.csv': 'text/csv; charset=utf-8',
  '.pdf': 'application/pdf',
};

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT는 1부터 65535까지의 정수여야 합니다.');
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end('읽기 요청만 지원합니다.');
    return;
  }

  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const segments = pathname.split('/');
    if (pathname.includes('\0') || pathname.includes('\\') || segments.some((part) => part.startsWith('.') || part === 'node_modules')) {
      response.writeHead(403);
      response.end('이 경로에 접근할 수 없습니다.');
      return;
    }

    let target = resolve(root, `.${pathname}`);
    if (target !== root && !target.startsWith(`${root}${sep}`)) {
      response.writeHead(403);
      response.end('이 경로에 접근할 수 없습니다.');
      return;
    }

    if ((await stat(target)).isDirectory()) target = resolve(target, 'index.html');
    target = await realpath(target);
    if (!target.startsWith(`${root}${sep}`)) {
      response.writeHead(403);
      response.end('이 경로에 접근할 수 없습니다.');
      return;
    }

    const content = await readFile(target);
    response.writeHead(200, {
      'Content-Type': types[extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': content.byteLength,
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    if (error instanceof URIError || error.code === 'ERR_INVALID_URL') {
      response.writeHead(400);
      response.end('잘못된 주소입니다.');
      return;
    }
    response.writeHead(error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500);
    response.end(error.code === 'ENOENT' || error.code === 'ENOTDIR' ? '파일을 찾을 수 없습니다.' : '파일을 읽을 수 없습니다.');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`실습 사이트: http://127.0.0.1:${port}`);
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `${port}번 포트가 사용 중입니다. PORT 환경 변수로 다른 포트를 지정해 주세요.` : `미리보기 서버를 시작할 수 없습니다. 오류 코드: ${error.code || '알 수 없음'}`);
  process.exitCode = 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
