import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseHeadersFile,
  resolveHeadersForPath,
  validateSecurityHeaders,
} from '../../vite.config.ts';

const root = process.cwd();
const headersSource = readFileSync(join(root, 'public', '_headers'), 'utf8');

function headersFor(source: string, pathname: string): Map<string, string> {
  return new Map(
    resolveHeadersForPath(parseHeadersFile(source), pathname).map((header) => [
      header.name.toLowerCase(),
      header.value,
    ]),
  );
}

describe('security headers policy', () => {
  it('ships an enforcing self-only CSP and companion security headers for every path', () => {
    const rules = parseHeadersFile(headersSource);
    expect(rules).toHaveLength(1);
    expect(rules[0]?.pattern).toBe('/*');
    expect(validateSecurityHeaders(headersSource)).toEqual([]);

    for (const pathname of ['/', '/stories/tortoise-and-hare/page-4', '/sw.js', '/audio/a.mp3']) {
      const headers = headersFor(headersSource, pathname);
      expect(headers.get('x-content-type-options')).toBe('nosniff');
      expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(headers.get('x-frame-options')).toBe('DENY');
      expect(headers.get('permissions-policy')).toContain('camera=()');
      const csp = headers.get('content-security-policy') ?? '';
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("script-src 'self'");
      expect(csp).toContain("style-src 'self' 'unsafe-inline'");
      expect(csp).toContain("img-src 'self'");
      expect(csp).toContain("font-src 'self'");
      expect(csp).toContain("media-src 'self'");
      expect(csp).toContain("connect-src 'self'");
      expect(csp).toContain("manifest-src 'self'");
      expect(csp).toContain("worker-src 'self'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("base-uri 'self'");
      expect(csp).toContain("form-action 'self'");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain("'unsafe-eval'");
      expect(csp).not.toMatch(/https?:|\*|data:|blob:/);
    }
  });

  it('parses later URL-pattern rules and resolves wildcard matches with last-wins headers', () => {
    const source = [
      '# comment',
      '/*',
      '  X-Test: root',
      '  X-Override: root',
      '',
      '/assets/*',
      '  Cache-Control: public, max-age=31536000',
      '  X-Override: assets',
    ].join('\n');
    const rules = parseHeadersFile(source);
    expect(rules).toHaveLength(2);
    expect(headersFor(source, '/assets/index.js').get('x-override')).toBe('assets');
    expect(headersFor(source, '/assets/index.js').get('x-test')).toBe('root');
    expect(headersFor(source, '/').get('x-override')).toBe('root');
    expect(headersFor(source, '/stories/page-1').has('cache-control')).toBe(false);
    expect(validateSecurityHeaders(source)).toEqual(
      expect.arrayContaining(['missing Content-Security-Policy header']),
    );
  });

  it('rejects malformed header syntax and duplicates', () => {
    expect(() => parseHeadersFile('  X-Test: before-rule')).toThrow(/before a rule/);
    expect(() => parseHeadersFile('not-a-rule')).toThrow(/must start with/);
    expect(() => parseHeadersFile('/*\n  Broken')).toThrow(/expected "Name: value"/);
    expect(() => parseHeadersFile('/*\n  Bad Name: value')).toThrow(/invalid header name/);
    expect(() => parseHeadersFile('/*\n  X-Test:')).toThrow(/empty value/);
    expect(() => parseHeadersFile('/*\n  X-Test: one\n  x-test: two')).toThrow(/duplicate header/);
  });

  it('rejects path-scoped rules that weaken security headers', () => {
    const rootCsp = headersFor(headersSource, '/').get('content-security-policy') ?? '';
    const weakenedCsp = rootCsp.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'");
    const cspSource = [
      headersSource.trimEnd(),
      '',
      '/stories/*',
      `  Content-Security-Policy: ${weakenedCsp}`,
    ].join('\n');
    expect(validateSecurityHeaders(cspSource)).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          `for "/stories/sample": CSP directive "script-src" must not allow 'unsafe-eval'`,
        ),
      ]),
    );

    const frameSource = [
      headersSource.trimEnd(),
      '',
      '/stories/*',
      '  X-Frame-Options: SAMEORIGIN',
    ].join('\n');
    expect(validateSecurityHeaders(frameSource)).toEqual(
      expect.arrayContaining(['for "/stories/sample": X-Frame-Options must be "DENY"']),
    );
  });

  it('rejects weakening or incomplete security header policies', () => {
    const weaken = (replace: (source: string) => string): string[] =>
      validateSecurityHeaders(replace(headersSource));

    expect(
      weaken((source) => source.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'")),
    ).toEqual(expect.arrayContaining([expect.stringContaining("must not allow 'unsafe-eval'")]));
    expect(
      weaken((source) => source.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")),
    ).toEqual(expect.arrayContaining([expect.stringContaining('unsupported source token')]));
    expect(
      weaken((source) => source.replace("img-src 'self'", "img-src 'self' https://cdn.example")),
    ).toEqual(expect.arrayContaining([expect.stringContaining('unsupported source token')]));
    expect(weaken((source) => source.replace("img-src 'self'", "img-src 'self' data:"))).toEqual(
      expect.arrayContaining([expect.stringContaining('unsupported source token')]),
    );
    expect(
      weaken((source) => source.replace("connect-src 'self'", "connect-src 'self' *")),
    ).toEqual(expect.arrayContaining([expect.stringContaining('unsupported source token')]));
    expect(weaken((source) => source.replace(/  Content-Security-Policy:.*\n/, ''))).toEqual(
      expect.arrayContaining(['missing Content-Security-Policy header']),
    );
    expect(weaken((source) => source.replace("connect-src 'self'; ", ''))).toEqual(
      expect.arrayContaining(['CSP missing required directive "connect-src"']),
    );
    expect(
      weaken((source) =>
        source.replace('X-Content-Type-Options: nosniff', 'X-Content-Type-Options: sniff'),
      ),
    ).toEqual(expect.arrayContaining(['X-Content-Type-Options must be "nosniff"']));
    expect(weaken((source) => source.replace(/  Referrer-Policy:.*\n/, ''))).toEqual(
      expect.arrayContaining(['missing Referrer-Policy header']),
    );
    expect(
      weaken((source) => source.replace(/  Referrer-Policy:.*/, '  Referrer-Policy: unsafe-url')),
    ).toEqual(expect.arrayContaining([expect.stringContaining('unsupported Referrer-Policy')]));
    expect(weaken((source) => source.replace('camera=()', 'camera=(self)'))).toEqual(
      expect.arrayContaining([expect.stringContaining('must have an empty allowlist')]),
    );
    expect(weaken((source) => source.replace(/  Permissions-Policy:.*\n/, ''))).toEqual(
      expect.arrayContaining(['missing Permissions-Policy header']),
    );
    expect(
      weaken((source) => source.replace('X-Frame-Options: DENY', 'X-Frame-Options: SAMEORIGIN')),
    ).toEqual(expect.arrayContaining(['X-Frame-Options must be "DENY"']));
    expect(weaken((source) => source.replace('/*', '/app/*'))).toEqual(
      expect.arrayContaining(['_headers must contain a site-wide "/*" rule']),
    );
  });
});
