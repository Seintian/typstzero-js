export type ProblemDetails = import('./types.js').ProblemDetails;
/**
 * @fileoverview Strongly typed RFC 9457 (`application/problem+json`) error class
 * and response parsing helpers for `@typstzero/client`.
 */
/**
 * @typedef {import('./types.js').ProblemDetails} ProblemDetails
 */
/**
 * Parses an HTTP `Retry-After` header into whole seconds (supports both delta-seconds
 * and HTTP-date formats).
 *
 * @param {string | null} headerValue - Raw `Retry-After` header value.
 * @returns {number | null} Non-negative seconds until retry, or `null` if absent/invalid.
 */
export declare function parseRetryAfter(headerValue: string | null): number | null;
/**
 * Typed error representing a non-2xx RFC 9457 Problem Details response from the TypstZero API.
 * Never includes credentials or API keys in its message or properties.
 */
export declare class TypstZeroError extends Error {
    /** @readonly @type {number} */
    readonly status: number;
    /** @readonly @type {string} */
    readonly code: string;
    /** @readonly @type {string} */
    readonly title: string;
    /** @readonly @type {string} */
    readonly detail: string;
    /** @readonly @type {string} */
    readonly type: string;
    /** @readonly @type {string | null} */
    readonly requestId: string | null;
    /** @readonly @type {number | null} */
    readonly retryAfter: number | null;
    /**
     * @param {Object} params
     * @param {number} params.status - HTTP status code.
     * @param {string} params.code - Stable machine-readable error code (e.g. `ERR_TYPST_COMPILE`).
     * @param {string} params.title - Short human-readable error title.
     * @param {string} params.detail - Detailed explanation of the failure.
     * @param {string} params.type - RFC 9457 problem type URI.
     * @param {string | null} params.requestId - Correlated `X-Request-Id` / `request_id` value.
     * @param {number | null} params.retryAfter - Parsed `Retry-After` seconds (typically set on `429`).
     */
    constructor({ status, code, title, detail, type, requestId, retryAfter }: {
        status: number;
        code: string;
        title: string;
        detail: string;
        type: string;
        requestId: string | null;
        retryAfter: number | null;
    });
}
/**
 * Converts a failed `Response` into a {@link TypstZeroError}, parsing RFC 9457
 * `application/problem+json` bodies when available and falling back gracefully otherwise.
 *
 * @param {Response} response - Non-OK HTTP response from `fetch`.
 * @returns {Promise<TypstZeroError>}
 */
export declare function errorFromResponse(response: Response): Promise<TypstZeroError>;
