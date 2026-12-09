export type OutputFormat = 'pdf' | 'pdf-a2b' | 'png';
export type BuiltinTemplateId = 'invoice-eu' | 'receipt' | 'certificate' | 'report' | (string & {});
export type ClientOptions = {
    /**
     * - TypstZero API key (`tz_live_...`), sent via `Authorization: Bearer <key>`. Optional for public endpoints (`listTemplates`, `healthz`, `readyz`).
     */
    apiKey?: string;
    /**
     * - Base URL of the TypstZero API (must be `https:` or `http:`).
     */
    baseUrl?: string;
    /**
     * - Default request timeout in milliseconds (must be a positive finite number).
     */
    timeoutMs?: number;
    /**
     * - Optional custom `fetch` implementation (defaults to `globalThis.fetch`).
     */
    fetch?: typeof globalThis.fetch;
    /**
     * - Optional additional HTTP headers merged into every request.
     */
    defaultHeaders?: Record<string, string>;
};
export type RequestOptions = {
    /**
     * - Optional caller-controlled `AbortSignal` to cancel the request.
     */
    signal?: AbortSignal;
    /**
     * - Optional per-request timeout override in milliseconds.
     */
    timeoutMs?: number;
    /**
     * - Optional per-request HTTP headers.
     */
    headers?: Record<string, string>;
};
export type VirtualTextFile = {
    /**
     * - Relative POSIX virtual path (depth <= 4, <= 128 bytes; e.g. `styles/theme.typ` or `data/items.csv`).
     */
    path: string;
    /**
     * - UTF-8 file contents.
     */
    content: string;
};
export type VirtualBase64Asset = {
    /**
     * - Relative POSIX virtual path (e.g. `assets/logo.png`).
     */
    name: string;
    /**
     * - Base64-encoded PNG or JPEG image bytes.
     */
    content_base64: string;
};
export type VirtualBinaryAsset = {
    /**
     * - Relative POSIX virtual path (e.g. `assets/logo.png`).
     */
    path: string;
    /**
     * - Raw PNG or JPEG bytes.
     */
    data: Uint8Array | ArrayBuffer | Blob;
    /**
     * - Optional MIME type (`image/png` or `image/jpeg`); inferred from file extension if omitted.
     */
    contentType?: string;
};
export type RenderFormatOptions = {
    /**
     * - Desired output format.
     */
    format?: OutputFormat;
    /**
     * - Rasterization DPI for `png` output (72–300, default 144).
     */
    dpi?: number;
    /**
     * - 1-indexed page number for `png` output (1–100, default 1).
     */
    page?: number;
};
export type CompileRequest = {
    /**
     * - Primary `main.typ` Typst source code.
     */
    source: string;
    /**
     * - Optional JSON-serializable data exposed to Typst at `/data.json`.
     */
    data?: unknown;
    /**
     * - Optional additional virtual text files (`.typ`, `.json`, `.csv`, `.toml`, `.yaml`, `.yml`, `.bib`, `.txt`).
     */
    files?: readonly VirtualTextFile[];
    /**
     * - Optional Base64-encoded PNG/JPEG image assets.
     */
    assets?: readonly VirtualBase64Asset[];
    /**
     * - Desired output format.
     */
    format?: OutputFormat;
    /**
     * - Rasterization DPI for `png` output (72–300).
     */
    dpi?: number;
    /**
     * - 1-indexed page number for `png` output (1–100).
     */
    page?: number;
};
export type MultipartCompileRequest = {
    /**
     * - Primary `main.typ` Typst source.
     */
    main: string | Uint8Array | Blob;
    /**
     * - Optional JSON-serializable data exposed to Typst at `/data.json`.
     */
    data?: unknown;
    /**
     * - Optional additional virtual text files.
     */
    files?: readonly VirtualTextFile[];
    /**
     * - Optional raw binary PNG/JPEG image assets.
     */
    assets?: readonly VirtualBinaryAsset[];
    /**
     * - Optional output format, DPI, and page parameters.
     */
    options?: RenderFormatOptions;
};
export type RenderTemplateRequest = {
    /**
     * - JSON-serializable template input data.
     */
    data?: unknown;
    /**
     * - Desired output format.
     */
    format?: OutputFormat;
    /**
     * - Rasterization DPI for `png` output (72–300).
     */
    dpi?: number;
    /**
     * - 1-indexed page number for `png` output (1–100).
     */
    page?: number;
};
export type RenderResult = {
    /**
     * - Rendered PDF or PNG bytes.
     */
    bytes: Uint8Array;
    /**
     * - Response MIME type (e.g. `application/pdf` or `image/png`).
     */
    contentType: string;
    /**
     * - Rendered page count from `X-TypstZero-Pages`, if present.
     */
    pages: number | null;
    /**
     * - Remaining monthly render quota from `X-TypstZero-Quota-Remaining`, if present.
     */
    quotaRemaining: number | null;
    /**
     * - Server-side render duration in milliseconds parsed from `Server-Timing`, if present.
     */
    renderMs: number | null;
    /**
     * - Correlated request ID from `X-Request-Id`, if present.
     */
    requestId: string | null;
    /**
     * - Returns a `Blob` wrapping `bytes` with `contentType`.
     */
    blob: () => Blob;
};
export type TemplateInfo = {
    /**
     * - URL-safe template identifier (e.g. `invoice-eu`).
     */
    id: string;
    /**
     * - Human-readable template name.
     */
    name: string;
    /**
     * - Short description of the template and expected JSON fields.
     */
    description: string;
    /**
     * - Example JSON payload string for quickstart usage.
     */
    sample_data_json: string;
};
export type HealthResponse = {
    /**
     * - Probe status string (`"ok"` or `"ready"`).
     */
    status: string;
};
export type ProblemDetails = {
    /**
     * - Problem type URI (e.g. `urn:typstzero:error:ERR_TYPST_COMPILE`).
     */
    type?: string;
    /**
     * - Short human-readable summary.
     */
    title?: string;
    /**
     * - HTTP status code.
     */
    status?: number;
    /**
     * - Stable machine-readable TypstZero error code.
     */
    code?: string;
    /**
     * - Human-readable explanation specific to this occurrence.
     */
    detail?: string;
    /**
     * - Correlated request identifier matching `X-Request-Id`.
     */
    request_id?: string;
};
/**
 * @fileoverview Shared JSDoc type definitions for the `@typstzero/client` SDK.
 * These types are checked strictly via `// @ts-check` and emitted to `types/*.d.ts`.
 */
/**
 * Supported TypstZero output formats.
 * - `'pdf'` — Standard PDF output (default).
 * - `'pdf-a2b'` — ISO 19005-2 archival PDF/A-2b output.
 * - `'png'` — Rasterized PNG image of a single page.
 *
 * @typedef {'pdf' | 'pdf-a2b' | 'png'} OutputFormat
 */
/**
 * Built-in TypstZero template identifiers (custom strings are also accepted for forward compatibility).
 *
 * @typedef {'invoice-eu' | 'receipt' | 'certificate' | 'report' | (string & {})} BuiltinTemplateId
 */
/**
 * Configuration options for constructing a {@link TypstZeroClient}.
 *
 * @typedef {Object} ClientOptions
 * @property {string} [apiKey] - TypstZero API key (`tz_live_...`), sent via `Authorization: Bearer <key>`. Optional for public endpoints (`listTemplates`, `healthz`, `readyz`).
 * @property {string} [baseUrl='https://api.typstzero.dev'] - Base URL of the TypstZero API (must be `https:` or `http:`).
 * @property {number} [timeoutMs=30000] - Default request timeout in milliseconds (must be a positive finite number).
 * @property {typeof globalThis.fetch} [fetch] - Optional custom `fetch` implementation (defaults to `globalThis.fetch`).
 * @property {Record<string, string>} [defaultHeaders] - Optional additional HTTP headers merged into every request.
 */
/**
 * Per-request execution options.
 *
 * @typedef {Object} RequestOptions
 * @property {AbortSignal} [signal] - Optional caller-controlled `AbortSignal` to cancel the request.
 * @property {number} [timeoutMs] - Optional per-request timeout override in milliseconds.
 * @property {Record<string, string>} [headers] - Optional per-request HTTP headers.
 */
/**
 * Additional virtual UTF-8 text file included in a multi-file Typst project.
 *
 * @typedef {Object} VirtualTextFile
 * @property {string} path - Relative POSIX virtual path (depth <= 4, <= 128 bytes; e.g. `styles/theme.typ` or `data/items.csv`).
 * @property {string} content - UTF-8 file contents.
 */
/**
 * Base64-encoded binary image asset for JSON `/v1/compile` requests.
 *
 * @typedef {Object} VirtualBase64Asset
 * @property {string} name - Relative POSIX virtual path (e.g. `assets/logo.png`).
 * @property {string} content_base64 - Base64-encoded PNG or JPEG image bytes.
 */
/**
 * Raw binary image asset for zero-Base64 `multipart/form-data` `/v1/compile` requests.
 *
 * @typedef {Object} VirtualBinaryAsset
 * @property {string} path - Relative POSIX virtual path (e.g. `assets/logo.png`).
 * @property {Uint8Array | ArrayBuffer | Blob} data - Raw PNG or JPEG bytes.
 * @property {string} [contentType] - Optional MIME type (`image/png` or `image/jpeg`); inferred from file extension if omitted.
 */
/**
 * Render output parameters shared across `/v1/compile` and `/v1/render/{template_id}`.
 *
 * @typedef {Object} RenderFormatOptions
 * @property {OutputFormat} [format='pdf'] - Desired output format.
 * @property {number} [dpi] - Rasterization DPI for `png` output (72–300, default 144).
 * @property {number} [page] - 1-indexed page number for `png` output (1–100, default 1).
 */
/**
 * JSON request payload for `POST /v1/compile`.
 *
 * @typedef {Object} CompileRequest
 * @property {string} source - Primary `main.typ` Typst source code.
 * @property {unknown} [data] - Optional JSON-serializable data exposed to Typst at `/data.json`.
 * @property {readonly VirtualTextFile[]} [files] - Optional additional virtual text files (`.typ`, `.json`, `.csv`, `.toml`, `.yaml`, `.yml`, `.bib`, `.txt`).
 * @property {readonly VirtualBase64Asset[]} [assets] - Optional Base64-encoded PNG/JPEG image assets.
 * @property {OutputFormat} [format='pdf'] - Desired output format.
 * @property {number} [dpi] - Rasterization DPI for `png` output (72–300).
 * @property {number} [page] - 1-indexed page number for `png` output (1–100).
 */
/**
 * Multipart (`multipart/form-data`, zero Base64) request payload for `POST /v1/compile`.
 *
 * @typedef {Object} MultipartCompileRequest
 * @property {string | Uint8Array | Blob} main - Primary `main.typ` Typst source.
 * @property {unknown} [data] - Optional JSON-serializable data exposed to Typst at `/data.json`.
 * @property {readonly VirtualTextFile[]} [files] - Optional additional virtual text files.
 * @property {readonly VirtualBinaryAsset[]} [assets] - Optional raw binary PNG/JPEG image assets.
 * @property {RenderFormatOptions} [options] - Optional output format, DPI, and page parameters.
 */
/**
 * JSON request payload for `POST /v1/render/{template_id}`.
 *
 * @typedef {Object} RenderTemplateRequest
 * @property {unknown} [data] - JSON-serializable template input data.
 * @property {OutputFormat} [format='pdf'] - Desired output format.
 * @property {number} [dpi] - Rasterization DPI for `png` output (72–300).
 * @property {number} [page] - 1-indexed page number for `png` output (1–100).
 */
/**
 * Successful binary render result returned by `compile`, `compileMultipart`, and `renderTemplate`.
 *
 * @typedef {Object} RenderResult
 * @property {Uint8Array} bytes - Rendered PDF or PNG bytes.
 * @property {string} contentType - Response MIME type (e.g. `application/pdf` or `image/png`).
 * @property {number | null} pages - Rendered page count from `X-TypstZero-Pages`, if present.
 * @property {number | null} quotaRemaining - Remaining monthly render quota from `X-TypstZero-Quota-Remaining`, if present.
 * @property {number | null} renderMs - Server-side render duration in milliseconds parsed from `Server-Timing`, if present.
 * @property {string | null} requestId - Correlated request ID from `X-Request-Id`, if present.
 * @property {() => Blob} blob - Returns a `Blob` wrapping `bytes` with `contentType`.
 */
/**
 * Built-in template metadata returned by `GET /v1/templates`.
 *
 * @typedef {Object} TemplateInfo
 * @property {string} id - URL-safe template identifier (e.g. `invoice-eu`).
 * @property {string} name - Human-readable template name.
 * @property {string} description - Short description of the template and expected JSON fields.
 * @property {string} sample_data_json - Example JSON payload string for quickstart usage.
 */
/**
 * Health or readiness probe response returned by `GET /healthz` and `GET /readyz`.
 *
 * @typedef {Object} HealthResponse
 * @property {string} status - Probe status string (`"ok"` or `"ready"`).
 */
/**
 * RFC 9457 `application/problem+json` error payload returned by TypstZero.
 *
 * @typedef {Object} ProblemDetails
 * @property {string} [type] - Problem type URI (e.g. `urn:typstzero:error:ERR_TYPST_COMPILE`).
 * @property {string} [title] - Short human-readable summary.
 * @property {number} [status] - HTTP status code.
 * @property {string} [code] - Stable machine-readable TypstZero error code.
 * @property {string} [detail] - Human-readable explanation specific to this occurrence.
 * @property {string} [request_id] - Correlated request identifier matching `X-Request-Id`.
 */
export {};
