// @ts-check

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
export function parseRetryAfter(headerValue) {
  if (!headerValue) {
    return null;
  }
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number.parseInt(trimmed, 10);
    return Number.isFinite(secs) && secs >= 0 ? secs : null;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const deltaSecs = Math.ceil((dateMs - Date.now()) / 1000);
    return Math.max(0, deltaSecs);
  }
  return null;
}

/**
 * Typed error representing a non-2xx RFC 9457 Problem Details response from the TypstZero API.
 * Never includes credentials or API keys in its message or properties.
 */
export class TypstZeroError extends Error {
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
  constructor({ status, code, title, detail, type, requestId, retryAfter }) {
    super(detail || title || `TypstZero API request failed with HTTP ${status}`);
    this.name = 'TypstZeroError';
    /** @readonly @type {number} */
    this.status = status;
    /** @readonly @type {string} */
    this.code = code;
    /** @readonly @type {string} */
    this.title = title;
    /** @readonly @type {string} */
    this.detail = detail;
    /** @readonly @type {string} */
    this.type = type;
    /** @readonly @type {string | null} */
    this.requestId = requestId;
    /** @readonly @type {number | null} */
    this.retryAfter = retryAfter;
  }
}

/**
 * Converts a failed `Response` into a {@link TypstZeroError}, parsing RFC 9457
 * `application/problem+json` bodies when available and falling back gracefully otherwise.
 *
 * @param {Response} response - Non-OK HTTP response from `fetch`.
 * @returns {Promise<TypstZeroError>}
 */
export async function errorFromResponse(response) {
  const headerRequestId = response.headers.get('x-request-id');
  const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  /** @type {ProblemDetails | null} */
  let problem = null;
  if (contentType.includes('json')) {
    try {
      const parsed = await response.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        problem = /** @type {ProblemDetails} */ (parsed);
      }
    } catch {
      // Malformed JSON error body; fall back to HTTP status metadata below.
    }
  }

  const status =
    typeof problem?.status === 'number' && Number.isInteger(problem.status)
      ? problem.status
      : response.status;
  const code =
    typeof problem?.code === 'string' && problem.code.trim()
      ? problem.code.trim()
      : `ERR_HTTP_${status}`;
  const title =
    typeof problem?.title === 'string' && problem.title.trim()
      ? problem.title.trim()
      : response.statusText || `HTTP ${status}`;
  const detail =
    typeof problem?.detail === 'string' && problem.detail.trim()
      ? problem.detail.trim()
      : title;
  const type =
    typeof problem?.type === 'string' && problem.type.trim()
      ? problem.type.trim()
      : 'about:blank';
  const requestId =
    typeof problem?.request_id === 'string' && problem.request_id.trim()
      ? problem.request_id.trim()
      : headerRequestId;

  return new TypstZeroError({
    status,
    code,
    title,
    detail,
    type,
    requestId: requestId || null,
    retryAfter,
  });
}
