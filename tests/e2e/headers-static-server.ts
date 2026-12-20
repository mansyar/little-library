import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import type { AddressInfo } from 'node:net';
import { parseHeadersFile, resolveHeadersForPath } from '../../vite.config.ts';

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
};

export interface HeadersStaticServer {
  readonly baseURL: string;
  readonly origin: string;
  readonly distDir: string;
  readonly headersSource: string;
  close(): Promise<void>;
}

function resolveRequestPath(distDir: string, pathname: string): string | undefined {
  const decoded = decodeURIComponent(pathname);
  const normalized = normalize(decoded).replace(/^([/\\])+/, '');
  const candidate = resolve(distDir, normalized);
  const root = resolve(distDir);
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) {
    return undefined;
  }
  return candidate;
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/**
 * Serves the production `dist/` directory the way the static-assets Worker
 * does for this verification: emitted `_headers` applied to every response,
 * exact MIME types, and SPA fallback to `index.html` for unknown document paths.
 */
export async function startHeadersStaticServer(distDir: string): Promise<HeadersStaticServer> {
  const resolvedDistDir = resolve(distDir);
  const headersSource = readFileSync(join(resolvedDistDir, '_headers'), 'utf8');
  const rules = parseHeadersFile(headersSource);
  const server: Server = createServer((request, response) => {
    const method = request.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' });
      response.end();
      return;
    }

    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      response.writeHead(400);
      response.end('Bad Request');
      return;
    }

    const resolved = resolveRequestPath(resolvedDistDir, pathname);
    if (resolved === undefined) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }

    let filePath = resolved;
    let status = 200;
    if (!isFile(filePath)) {
      // Static-assets SPA fallback: unknown document paths return index.html.
      filePath = join(resolvedDistDir, 'index.html');
      status = 200;
    }

    const extension = extname(filePath).toLowerCase();
    const body = readFileSync(filePath);
    const headers: Record<string, string> = {
      'Content-Type': MIME_TYPES[extension] ?? 'application/octet-stream',
      'Content-Length': String(body.byteLength),
    };
    for (const header of resolveHeadersForPath(rules, pathname)) {
      headers[header.name] = header.value;
    }
    response.writeHead(status, headers);
    response.end(method === 'HEAD' ? undefined : body);
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', rejectListen);
      resolveListen();
    });
  });
  const { port } = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${port}`;

  return {
    baseURL: origin,
    origin,
    distDir: resolvedDistDir,
    headersSource,
    close: async () => {
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
      await new Promise<void>((resolveClose, rejectClose) => {
        server.close((error) => (error === undefined ? resolveClose() : rejectClose(error)));
      });
    },
  };
}

export function emittedAssetPaths(distDir: string): string[] {
  const indexPath = join(distDir, 'index.html');
  if (!existsSync(indexPath)) {
    return [];
  }
  const html = readFileSync(indexPath, 'utf8');
  return [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map(
    (match) => `/${match[1] ?? ''}`,
  );
}
