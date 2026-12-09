export type BuiltinTemplateId = import('./types.js').BuiltinTemplateId;
export type ClientOptions = import('./types.js').ClientOptions;
export type CompileRequest = import('./types.js').CompileRequest;
export type HealthResponse = import('./types.js').HealthResponse;
export type MultipartCompileRequest = import('./types.js').MultipartCompileRequest;
export type RenderResult = import('./types.js').RenderResult;
export type RenderTemplateRequest = import('./types.js').RenderTemplateRequest;
export type RequestOptions = import('./types.js').RequestOptions;
export type TemplateInfo = import('./types.js').TemplateInfo;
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
export declare const DEFAULT_BASE_URL: string;
/**
 * Default request timeout in milliseconds (30 seconds).
 * @type {number}
 */
export declare const DEFAULT_TIMEOUT_MS: number;
/**
 * Zero-dependency client for the TypstZero PDF, PDF/A-2b, and PNG compilation API.
 *
 * Works across Node.js 18+, Deno, Bun, and Cloudflare Workers using standard Web APIs.
 */
export declare class TypstZeroClient {
    #private;
    /**
     * Creates a new TypstZero API client.
     *
     * @param {ClientOptions} [options={}]
     */
    constructor(options?: ClientOptions);
    /**
     * Normalized API base URL without a trailing slash.
     * @returns {string}
     */
    get baseUrl(): string;
    /**
     * Compiles a single-file or multi-file Typst project via `POST /v1/compile` (`application/json`).
     *
     * @param {CompileRequest} request - Typst source, optional JSON data, virtual files, assets, and format options.
     * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
     * @returns {Promise<RenderResult>}
     */
    compile(request: CompileRequest, options?: RequestOptions): Promise<RenderResult>;
    /**
     * Compiles a multi-file Typst project via `POST /v1/compile` using `multipart/form-data`
     * (zero Base64 overhead for binary PNG/JPEG assets).
     *
     * @param {MultipartCompileRequest} request - `main.typ` source, optional virtual text files, binary assets, data, and render options.
     * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
     * @returns {Promise<RenderResult>}
     */
    compileMultipart(request: MultipartCompileRequest, options?: RequestOptions): Promise<RenderResult>;
    /**
     * Renders a built-in TypstZero template via `POST /v1/render/{template_id}`.
     *
     * @param {BuiltinTemplateId} templateId - Template identifier (e.g. `'invoice-eu'`, `'receipt'`, `'certificate'`, `'report'`).
     * @param {RenderTemplateRequest} [request={}] - Template JSON data and output format options.
     * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
     * @returns {Promise<RenderResult>}
     */
    renderTemplate(templateId: BuiltinTemplateId, request?: RenderTemplateRequest, options?: RequestOptions): Promise<RenderResult>;
    /**
     * Lists built-in document templates and their example JSON payloads via `GET /v1/templates`.
     *
     * @param {RequestOptions} [options] - Optional per-request signal, timeout, or extra headers.
     * @returns {Promise<TemplateInfo[]>}
     */
    listTemplates(options?: RequestOptions): Promise<TemplateInfo[]>;
    /**
     * Queries the API server liveness probe (`GET /healthz`).
     *
     * @param {RequestOptions} [options]
     * @returns {Promise<HealthResponse>}
     */
    healthz(options?: RequestOptions): Promise<HealthResponse>;
    /**
     * Queries the API server readiness probe (`GET /readyz`).
     *
     * @param {RequestOptions} [options]
     * @returns {Promise<HealthResponse>}
     */
    readyz(options?: RequestOptions): Promise<HealthResponse>;
}
