// @ts-check

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_BASE_URL,
  DEFAULT_TIMEOUT_MS,
  TypstZeroClient,
  TypstZeroError,
  parseRetryAfter,
} from '../src/index.js';

/**
 * Helper to create a mocked binary PDF/PNG `Response`.
 *
 * @param {Uint8Array} bytes
 * @param {Record<string, string>} [headers]
 * @returns {Response}
 */
function makeBinaryResponse(bytes, headers = {}) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Response(copy, {
    status: 200,
    headers: {
      'content-type': 'application/pdf',
      'x-typstzero-pages': '2',
      'x-typstzero-quota-remaining': '998',
      'server-timing': 'render;dur=42.5',
      'x-request-id': 'req-123',
      ...headers,
    },
  });
}

describe('TypstZeroClient constructor validation', () => {
  it('uses production defaults when options are omitted', () => {
    const client = new TypstZeroClient({ fetch: async () => new Response() });
    assert.equal(client.baseUrl, DEFAULT_BASE_URL);
    assert.equal(DEFAULT_TIMEOUT_MS, 30_000);
  });

  it('normalizes trailing slashes on baseUrl', () => {
    const client = new TypstZeroClient({
      baseUrl: 'http://127.0.0.1:8080///',
      fetch: async () => new Response(),
    });
    assert.equal(client.baseUrl, 'http://127.0.0.1:8080');
  });

  it('rejects non-http(s) baseUrl protocols', () => {
    assert.throws(
      () => new TypstZeroClient({ baseUrl: 'javascript:alert(1)' }),
      TypeError
    );
    assert.throws(
      () => new TypstZeroClient({ baseUrl: 'file:///etc/passwd' }),
      TypeError
    );
  });

  it('rejects invalid timeoutMs', () => {
    assert.throws(() => new TypstZeroClient({ timeoutMs: 0 }), RangeError);
    assert.throws(() => new TypstZeroClient({ timeoutMs: -5 }), RangeError);
    assert.throws(() => new TypstZeroClient({ timeoutMs: Number.NaN }), RangeError);
  });
});

describe('TypstZeroClient.compile()', () => {
  it('sends Bearer auth, JSON body, and parses response headers', async () => {
    /** @type {{ url: string, init: RequestInit } | null} */
    let captured = null;
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF

    const client = new TypstZeroClient({
      apiKey: 'tz_live_test_key',
      baseUrl: 'https://api.typstzero.dev/',
      fetch: async (url, init = {}) => {
        captured = { url: String(url), init };
        return makeBinaryResponse(pdfBytes);
      },
    });

    const result = await client.compile({
      source: '= Hello',
      data: { title: 'Demo' },
      format: 'pdf-a2b',
    });

    assert.ok(captured);
    assert.equal(captured.url, 'https://api.typstzero.dev/v1/compile');
    assert.equal(captured.init.method, 'POST');
    const headers = new Headers(captured.init.headers);
    assert.equal(headers.get('authorization'), 'Bearer tz_live_test_key');
    assert.equal(headers.get('content-type'), 'application/json');
    assert.deepEqual(JSON.parse(String(captured.init.body)), {
      source: '= Hello',
      data: { title: 'Demo' },
      format: 'pdf-a2b',
    });

    assert.deepEqual(result.bytes, pdfBytes);
    assert.equal(result.contentType, 'application/pdf');
    assert.equal(result.pages, 2);
    assert.equal(result.quotaRemaining, 998);
    assert.equal(result.renderMs, 42.5);
    assert.equal(result.requestId, 'req-123');
    const blob = result.blob();
    assert.equal(blob.type, 'application/pdf');
    assert.equal(blob.size, 4);
  });

  it('requires apiKey for authenticated endpoints', async () => {
    const client = new TypstZeroClient({ fetch: async () => new Response() });
    await assert.rejects(
      () => client.compile({ source: '= Hello' }),
      /requires an apiKey/
    );
  });
});

describe('TypstZeroClient.compileMultipart()', () => {
  it('assembles main.typ, data.json, options, text files, and binary assets without Base64', async () => {
    /** @type {FormData | null} */
    let capturedForm = null;
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

    const client = new TypstZeroClient({
      apiKey: 'tz_live_secret',
      fetch: async (_url, init = {}) => {
        assert.ok(init.body instanceof FormData);
        capturedForm = init.body;
        const headers = new Headers(init.headers);
        assert.equal(headers.get('content-type'), null);
        return makeBinaryResponse(pngBytes, { 'content-type': 'image/png' });
      },
    });

    const res = await client.compileMultipart({
      main: '= Multi-file',
      data: { invoice: 'INV-1' },
      files: [{ path: 'styles/theme.typ', content: '#let c = blue' }],
      assets: [{ path: 'assets/logo.png', data: pngBytes }],
      options: { format: 'png', dpi: 150, page: 1 },
    });

    assert.equal(res.contentType, 'image/png');
    assert.ok(capturedForm);
    const mainEntry = capturedForm.get('main.typ');
    assert.ok(mainEntry instanceof Blob);
    assert.equal(await mainEntry.text(), '= Multi-file');

    const dataEntry = capturedForm.get('data.json');
    assert.ok(dataEntry instanceof Blob);
    assert.deepEqual(JSON.parse(await dataEntry.text()), { invoice: 'INV-1' });

    const optionsEntry = capturedForm.get('options');
    assert.ok(optionsEntry instanceof Blob);
    assert.deepEqual(JSON.parse(await optionsEntry.text()), {
      format: 'png',
      dpi: 150,
      page: 1,
    });

    const themeEntry = capturedForm.get('styles/theme.typ');
    assert.ok(themeEntry instanceof Blob);
    assert.equal(await themeEntry.text(), '#let c = blue');

    const logoEntry = capturedForm.get('assets/logo.png');
    assert.ok(logoEntry instanceof Blob);
    assert.equal(logoEntry.type, 'image/png');
    assert.deepEqual(new Uint8Array(await logoEntry.arrayBuffer()), pngBytes);
  });

  it('snapshots Uint8Array subarray views without mutating queued Blob payloads', async () => {
    /** @type {Blob | null} */
    let capturedBlob = null;
    const backing = new Uint8Array([0x00, 0x89, 0x50, 0x4e, 0x47, 0xff]);
    const slice = backing.subarray(1, 5);

    const client = new TypstZeroClient({
      apiKey: 'tz_bench_key',
      fetch: async (_url, init = {}) => {
        const fd = /** @type {FormData} */ (init.body);
        capturedBlob = /** @type {Blob} */ (fd.get('assets/slice.png'));
        return makeBinaryResponse(new Uint8Array([0x25, 0x50, 0x44, 0x46]));
      },
    });

    await client.compileMultipart({
      main: '= Slice',
      assets: [{ path: 'assets/slice.png', data: slice }],
    });
    // Mutate the caller's buffer after compileMultipart resolves; Blob must stay intact.
    slice.fill(0xaa);
    assert.ok(capturedBlob);
    assert.deepEqual(
      new Uint8Array(await capturedBlob.arrayBuffer()),
      new Uint8Array([0x89, 0x50, 0x4e, 0x47])
    );
  });

  it('rejects malformed file and asset entries cleanly', async () => {
    const client = new TypstZeroClient({
      apiKey: 'tz_bench_key',
      fetch: async () => makeBinaryResponse(new Uint8Array([1])),
    });
    await assert.rejects(
      () =>
        client.compileMultipart({
          main: '= Bad',
          files: [/** @type {any} */ ({ path: 'a.typ', content: 123 })],
        }),
      TypeError
    );
    await assert.rejects(
      () =>
        client.compileMultipart({
          main: '= Bad',
          assets: [/** @type {any} */ ({ path: 'a.png', data: null })],
        }),
      TypeError
    );
  });
});

describe('TypstZeroClient.renderTemplate() & public endpoints', () => {
  it('URL-encodes templateId and posts JSON payload', async () => {
    /** @type {string} */
    let calledUrl = '';
    const client = new TypstZeroClient({
      apiKey: 'tz_live_key',
      fetch: async (url) => {
        calledUrl = String(url);
        return makeBinaryResponse(new Uint8Array([1, 2, 3]));
      },
    });

    await client.renderTemplate('invoice-eu', {
      format: 'pdf-a2b',
      data: { total: '35.38' },
    });
    assert.equal(calledUrl, 'https://api.typstzero.dev/v1/render/invoice-eu');
  });

  it('calls listTemplates, healthz, and readyz without requiring an API key', async () => {
    /** @type {string[]} */
    const urls = [];
    const client = new TypstZeroClient({
      fetch: async (url, init = {}) => {
        const headers = new Headers(init.headers);
        assert.equal(headers.get('authorization'), null);
        const s = String(url);
        urls.push(s);
        if (s.endsWith('/v1/templates')) {
          return new Response(
            JSON.stringify([
              {
                id: 'invoice-eu',
                name: 'EU VAT Invoice',
                description: 'Invoice template',
                sample_data_json: '{}',
              },
            ]),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({ status: s.endsWith('/readyz') ? 'ready' : 'ok' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    const templates = await client.listTemplates();
    assert.equal(templates.length, 1);
    assert.equal(templates[0].id, 'invoice-eu');

    assert.deepEqual(await client.healthz(), { status: 'ok' });
    assert.deepEqual(await client.readyz(), { status: 'ready' });
    assert.deepEqual(urls, [
      'https://api.typstzero.dev/v1/templates',
      'https://api.typstzero.dev/healthz',
      'https://api.typstzero.dev/readyz',
    ]);
  });
});

describe('RFC 9457 error handling & Retry-After', () => {
  it('maps application/problem+json and Retry-After into TypstZeroError', async () => {
    const client = new TypstZeroClient({
      apiKey: 'tz_live_never_leak_me',
      fetch: async () =>
        new Response(
          JSON.stringify({
            type: 'urn:typstzero:error:ERR_RATE_LIMITED',
            title: 'Rate Limit Exceeded',
            status: 429,
            code: 'ERR_RATE_LIMITED',
            detail: 'Too many requests; retry later.',
            request_id: '550e8400-e29b-41d4-a716-446655440000',
          }),
          {
            status: 429,
            headers: {
              'content-type': 'application/problem+json',
              'retry-after': '15',
              'x-request-id': '550e8400-e29b-41d4-a716-446655440000',
            },
          }
        ),
    });

    await assert.rejects(
      () => client.compile({ source: '= Test' }),
      (err) => {
        assert.ok(err instanceof TypstZeroError);
        assert.equal(err.status, 429);
        assert.equal(err.code, 'ERR_RATE_LIMITED');
        assert.equal(err.title, 'Rate Limit Exceeded');
        assert.equal(err.detail, 'Too many requests; retry later.');
        assert.equal(err.type, 'urn:typstzero:error:ERR_RATE_LIMITED');
        assert.equal(err.requestId, '550e8400-e29b-41d4-a716-446655440000');
        assert.equal(err.retryAfter, 15);
        assert.ok(!err.message.includes('tz_live_never_leak_me'));
        return true;
      }
    );
  });

  it('falls back cleanly for non-JSON HTTP error responses', async () => {
    const client = new TypstZeroClient({
      apiKey: 'tz_live_key',
      fetch: async () =>
        new Response('Bad Gateway', {
          status: 502,
          statusText: 'Bad Gateway',
          headers: { 'content-type': 'text/plain', 'x-request-id': 'edge-502' },
        }),
    });

    await assert.rejects(
      () => client.compile({ source: '= Test' }),
      (err) => {
        assert.ok(err instanceof TypstZeroError);
        assert.equal(err.status, 502);
        assert.equal(err.code, 'ERR_HTTP_502');
        assert.equal(err.requestId, 'edge-502');
        assert.equal(err.retryAfter, null);
        return true;
      }
    );
  });

  it('parses delta-seconds and HTTP-date Retry-After headers', () => {
    assert.equal(parseRetryAfter('30'), 30);
    assert.equal(parseRetryAfter('0'), 0);
    assert.equal(parseRetryAfter(null), null);
    assert.equal(parseRetryAfter('invalid'), null);
    const future = new Date(Date.now() + 10_000).toUTCString();
    const parsed = parseRetryAfter(future);
    assert.ok(parsed !== null && parsed >= 8 && parsed <= 12);
  });

  it('honors caller AbortSignal cancellation', async () => {
    const controller = new AbortController();
    controller.abort(new Error('user-cancelled'));

    const client = new TypstZeroClient({
      apiKey: 'tz_live_key',
      fetch: async (_url, init = {}) => {
        assert.equal(init.signal?.aborted, true);
        throw init.signal?.reason;
      },
    });

    await assert.rejects(
      () => client.compile({ source: '= Test' }, { signal: controller.signal }),
      /user-cancelled/
    );
  });

  it('avoids creating an orphaned AbortSignal.timeout in the fallback path', async () => {
    const originalAny = AbortSignal.any;
    const originalTimeout = AbortSignal.timeout;
    let timeoutCalls = 0;
    try {
      Object.defineProperty(AbortSignal, 'any', { value: undefined, configurable: true });
      Object.defineProperty(AbortSignal, 'timeout', {
        value: (/** @type {number} */ ms) => {
          timeoutCalls += 1;
          return originalTimeout.call(AbortSignal, ms);
        },
        configurable: true,
      });

      const controller = new AbortController();
      const client = new TypstZeroClient({
        apiKey: 'tz_bench_key',
        fetch: async (_url, init = {}) => {
          assert.ok(init.signal);
          assert.equal(init.signal.aborted, false);
          return makeBinaryResponse(new Uint8Array([0x25, 0x50, 0x44, 0x46]));
        },
      });
      await client.compile({ source: '= Test' }, { signal: controller.signal });
      assert.equal(timeoutCalls, 0);
    } finally {
      Object.defineProperty(AbortSignal, 'any', { value: originalAny, configurable: true });
      Object.defineProperty(AbortSignal, 'timeout', { value: originalTimeout, configurable: true });
    }
  });
});
