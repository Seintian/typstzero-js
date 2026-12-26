// @ts-check

/**
 * @fileoverview Official zero-dependency Web-Standard HTTP client for the TypstZero API.
 */

import { errorFromResponse } from './errors.js';

/**
 * @typedef {import('./types.js').BuiltinTemplateId} BuiltinTemplateId
 * @typedef {import('./types.js').ClientOptions} ClientOptions
 * @typedef {import('./types.js').CompileRequest} CompileRequest
 * @typedef {import('./types.js').HealthResponse} HealthResponse
 * @typedef {import('./types.js').MultipartCompileRequest} MultipartCompileRequest
 * @typedef {import('./types.js').RenderResult} RenderResult
 * @typedef {import('./types.js').RenderTemplateRequest} RenderTemplateRequest
 * @typedef {import('./types.js').RequestOptions} RequestOptions
 * @typedef {import('./types.js').TemplateInfo} TemplateInfo
 */

/**
 * Default production TypstZero API base URL.
 * @type {string}
 */
export const DEFAULT_BASE_URL = 'https://api.typstzero.dev';

/**
 * Default request timeout in milliseconds (30 seconds).
 * @type {number}
 */
export const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * Validates and normalizes an API base URL (must use `http:` or `https:`, trailing slashes stripped).
 *
 * @param {string} rawUrl
 * @returns {string}
 */
function normalizeBaseUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new TypeError(`Invalid TypstZero baseUrl: "${rawUrl}"`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new TypeError(
      `TypstZero baseUrl must use http: or https: protocol (received "${parsed.protocol}")`
    );
  }
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
}

/**
 * Parses an optional integer HTTP response header.
 *
 * @param {string | null} value
 * @returns {number | null}
 */
function parseOptionalInt(value) {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(num) ? num : null;
}

/**
 * Extracts `render;dur=<ms>` from a `Server-Timing` header.
 *
 * @param {string | null} headerValue
 * @returns {number | null}
 */
function parseRenderDurationMs(headerValue) {
  if (!headerValue) {
    return null;
  }
  const match = /(?:^|,)\s*render\s*;\s*[^,]*?\bdur\s*=\s*([0-9]+(?:\.[0-9]+)?)/i.exec(headerValue);
  if (!match) {
    return null;
  }
  const duration = Number.parseFloat(match[1]);
  return Number.isFinite(duration) && duration >= 0 ? duration : null;
}

/**
 * Infers an image MIME type from a virtual file path extension when not explicitly provided.
 *
 * @param {string} path
 * @returns {string}
 */
function inferAssetContentType(path) {
  const lower = path.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (lower.endsWith('.png')) {
    return 'image/png';
  }
  return 'application/octet-stream';
}

/**
 * Converts a string or binary payload into a `Blob` suitable for `FormData.append`.
 *
 * @param {string | Uint8Array | ArrayBuffer | Blob} value
 * @param {string} contentType
 * @returns {Blob}
 */
function toBlob(value, contentType) {
  if (value instanceof Blob) {
    return value.type ? value : new Blob([value], { type: contentType });
  }
  if (value instanceof Uint8Array) {
    if (typeof ArrayBuffer === 'function' && value.buffer instanceof ArrayBuffer) {
      // Blob snapshots the view range directly; avoid a redundant copy (F10).
      return new Blob([/** @type {BlobPart} */ (value)], { type: contentType });
    }
    const copy = new Uint8Array(value.byteLength);
    copy.set(value);
    return new Blob([copy], { type: contentType });
  }
  if (value instanceof ArrayBuffer) {
    return new Blob([value], { type: contentType });
  }
  return new Blob([value], { type: contentType });
}

/**
 * Builds an {@link AbortSignal} that honors both a timeout and an optional caller-supplied signal.
 *
 * @param {number} timeoutMs
 * @param {AbortSignal | undefined} userSignal
 * @returns {{ signal: AbortSignal, cleanup: () => void }}
 */
function buildRequestSignal(timeoutMs, userSignal) {
  if (userSignal?.aborted) {
    return { signal: userSignal, cleanup: () => {} };
  }
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    if (!userSignal) {
      return { signal: AbortSignal.timeout(timeoutMs), cleanup: () => {} };
    }
    if (typeof AbortSignal.any === 'function') {
      return {
        signal: AbortSignal.any([userSignal, AbortSignal.timeout(timeoutMs)]),
        cleanup: () => {},
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError'));
  }, timeoutMs);

  const onUserAbort = () => {
    controller.abort(userSignal?.reason);
  };
  if (userSignal) {
    userSignal.addEventListener('abort', onUserAbort, { once: true });
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (userSignal) {
        userSignal.removeEventListener('abort', onUserAbort);
      }
    },
  };
}

/**
 * Zero-dependency client for the TypstZero PDF, PDF/A-2b, and PNG compilation API.
 *
 * Works across Node.js 18+, Deno, Bun, and Cloudflare Workers using standard Web APIs.
 */
export class TypstZeroClient {
  /** @type {string | null} */
  #apiKey;
  /** @type {string} */
  #baseUrl;
  /** @type {number} */
  #timeoutMs;
  /** @type {typeof globalThis.fetch} */
  #fetch;
  /** @type {Readonly<Record<string, string>>} */
  #defaultHeaders;

  /**
   * Creates a new TypstZero API client.
   *
   * @param {ClientOptions} [options={}]
   */
  constructor(options = {}) {
    const rawKey = options.apiKey;
    if (rawKey !== undefined && typeof rawKey !== 'string') {
      throw new TypeError('TypstZero apiKey must be a string when provided');
    }
    const trimmedKey = rawKey ? rawKey.trim() : '';
    this.#apiKey = trimmedKey || null;

    this.#baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);

    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError('TypstZero timeoutMs must be a positive finite number');
    }
    this.#timeoutMs = timeoutMs;

    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function') {
      throw new TypeError(
        'No global fetch implementation found; pass options.fetch or upgrade to Node.js 18+'
      );
    }
    this.#fetch = fetchImpl;
    this.#defaultHeaders = Object.freeze({ ...(options.defaultHeaders ?? {}) });
  }

  /**
   * Normalized API base URL without a trailing slash.
   * @returns {string}
   */
  get baseUrl() {
    return this.#baseUrl;
  }

  /**
   * Compiles a single-file or multi-file Typst project via `POST /v1/compile` (`application/json`).
   *
   * @param {CompileRequest} request - Typst source, optional JSON data, virtual files, assets, and format options.
   * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
   * @returns {Promise<RenderResult>}
   */
  async compile(request, options) {
    if (!request || typeof request.source !== 'string') {
      throw new TypeError('compile() requires a request object with a string "source" property');
    }
    const response = await this.#request('/v1/compile', {
      method: 'POST',
      requireAuth: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      options,
    });
    return this.#parseRenderResponse(response);
  }

  /**
   * Compiles a multi-file Typst project via `POST /v1/compile` using `multipart/form-data`
   * (zero Base64 overhead for binary PNG/JPEG assets).
   *
   * @param {MultipartCompileRequest} request - `main.typ` source, optional virtual text files, binary assets, data, and render options.
   * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
   * @returns {Promise<RenderResult>}
   */
  async compileMultipart(request, options) {
    if (!request || request.main === undefined || request.main === null) {
      throw new TypeError('compileMultipart() requires a request object with a "main" property');
    }

    const form = new FormData();
    form.append('main.typ', toBlob(request.main, 'text/plain; charset=utf-8'), 'main.typ');

    if (request.data !== undefined) {
      form.append(
        'data.json',
        new Blob([JSON.stringify(request.data)], { type: 'application/json' }),
        'data.json'
      );
    }

    if (request.options !== undefined) {
      form.append(
        'options',
        new Blob([JSON.stringify(request.options)], { type: 'application/json' }),
        'options.json'
      );
    }

    if (request.files) {
      for (const file of request.files) {
        if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') {
          throw new TypeError('Each entry in request.files must have string "path" and "content"');
        }
        form.append(file.path, toBlob(file.content, 'text/plain; charset=utf-8'), file.path);
      }
    }

    if (request.assets) {
      for (const asset of request.assets) {
        if (!asset || typeof asset.path !== 'string' || !asset.data) {
          throw new TypeError('Each entry in request.assets must have "path" and binary "data"');
        }
        const mime = asset.contentType || inferAssetContentType(asset.path);
        form.append(asset.path, toBlob(asset.data, mime), asset.path);
      }
    }

    const response = await this.#request('/v1/compile', {
      method: 'POST',
      requireAuth: true,
      body: form,
      options,
    });
    return this.#parseRenderResponse(response);
  }

  /**
   * Renders a built-in TypstZero template via `POST /v1/render/{template_id}`.
   *
   * @param {BuiltinTemplateId} templateId - Template identifier (e.g. `'invoice-eu'`, `'receipt'`, `'certificate'`, `'report'`).
   * @param {RenderTemplateRequest} [request={}] - Template JSON data and output format options.
   * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
   * @returns {Promise<RenderResult>}
   */
  async renderTemplate(templateId, request = {}, options) {
    if (typeof templateId !== 'string' || !templateId.trim()) {
      throw new TypeError('renderTemplate() requires a non-empty string templateId');
    }
    const encodedId = encodeURIComponent(templateId.trim());
    const response = await this.#request(`/v1/render/${encodedId}`, {
      method: 'POST',
      requireAuth: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      options,
    });
    return this.#parseRenderResponse(response);
  }

  /**
   * Lists built-in document templates and their example JSON payloads via `GET /v1/templates`.
   *
   * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
   * @returns {Promise<TemplateInfo[]>}
   */
  async listTemplates(options) {
    const response = await this.#request('/v1/templates', {
      method: 'GET',
      requireAuth: false,
      options,
    });
    return /** @type {Promise<TemplateInfo[]>} */ (response.json());
  }

  /**
   * Queries the API server liveness probe (`GET /healthz`).
   *
   * @param {RequestOptions} [options]
   * @returns {Promise<HealthResponse>}
   */
  async healthz(options) {
    const response = await this.#request('/healthz', {
      method: 'GET',
      requireAuth: false,
      options,
    });
    return /** @type {Promise<HealthResponse>} */ (response.json());
  }

  /**
   * Queries the API server readiness probe (`GET /readyz`).
   *
   * @param {RequestOptions} [options]
   * @returns {Promise<HealthResponse>}
   */
  async readyz(options) {
    const response = await this.#request('/readyz', {
      method: 'GET',
      requireAuth: false,
      options,
    });
    return /** @type {Promise<HealthResponse>} */ (response.json());
  }

  /**
   * Executes an HTTP request against the configured TypstZero base URL.
   *
   * @param {string} path
   * @param {Object} init
   * @param {'GET' | 'POST'} init.method
   * @param {boolean} init.requireAuth
   * @param {Record<string, string>} [init.headers]
   * @param {string | FormData} [init.body]
   * @param {RequestOptions} [init.options]
   * @returns {Promise<Response>}
   */
  async #request(path, { method, requireAuth, headers, body, options }) {
    if (requireAuth && !this.#apiKey) {
      throw new Error(
        `TypstZeroClient requires an apiKey to call ${method} ${path}. Pass { apiKey: "tz_live_..." } to new TypstZeroClient().`
      );
    }

    const timeoutMs = options?.timeoutMs ?? this.#timeoutMs;
    if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError('Request timeoutMs must be a positive finite number');
    }

    const mergedHeaders = new Headers(this.#defaultHeaders);
    if (headers) {
      for (const [key, value] of Object.entries(headers)) {
        mergedHeaders.set(key, value);
      }
    }
    if (options?.headers) {
      for (const [key, value] of Object.entries(options.headers)) {
        mergedHeaders.set(key, value);
      }
    }
    if (requireAuth && this.#apiKey) {
      mergedHeaders.set('Authorization', `Bearer ${this.#apiKey}`);
    }

    const { signal, cleanup } = buildRequestSignal(timeoutMs, options?.signal);
    try {
      const response = await this.#fetch(`${this.#baseUrl}${path}`, {
        method,
        headers: mergedHeaders,
        body,
        signal,
      });
      if (!response.ok) {
        throw await errorFromResponse(response);
      }
      return response;
    } finally {
      cleanup();
    }
  }

  /**
   * Parses a successful binary render response and extracts TypstZero response metadata headers.
   *
   * @param {Response} response
   * @returns {Promise<RenderResult>}
   */
  async #parseRenderResponse(response) {
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const pages = parseOptionalInt(response.headers.get('x-typstzero-pages'));
    const quotaRemaining = parseOptionalInt(response.headers.get('x-typstzero-quota-remaining'));
    const renderMs = parseRenderDurationMs(response.headers.get('server-timing'));
    const requestId = response.headers.get('x-request-id');

    return {
      bytes,
      contentType,
      pages,
      quotaRemaining,
      renderMs,
      requestId,
      blob() {
        return new Blob([bytes], { type: contentType });
      },
    };
  }
}
