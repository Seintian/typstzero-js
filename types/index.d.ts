export type OutputFormat = import('./types.js').OutputFormat;
export type BuiltinTemplateId = import('./types.js').BuiltinTemplateId;
export type ClientOptions = import('./types.js').ClientOptions;
export type RequestOptions = import('./types.js').RequestOptions;
export type VirtualTextFile = import('./types.js').VirtualTextFile;
export type VirtualBase64Asset = import('./types.js').VirtualBase64Asset;
export type VirtualBinaryAsset = import('./types.js').VirtualBinaryAsset;
export type RenderFormatOptions = import('./types.js').RenderFormatOptions;
export type CompileRequest = import('./types.js').CompileRequest;
export type MultipartCompileRequest = import('./types.js').MultipartCompileRequest;
export type RenderTemplateRequest = import('./types.js').RenderTemplateRequest;
export type RenderResult = import('./types.js').RenderResult;
export type TemplateInfo = import('./types.js').TemplateInfo;
export type HealthResponse = import('./types.js').HealthResponse;
export type ProblemDetails = import('./types.js').ProblemDetails;
/**
 * @fileoverview Public entry point for `@typstzero/client`.
 */
/**
 * @typedef {import('./types.js').OutputFormat} OutputFormat
 * @typedef {import('./types.js').BuiltinTemplateId} BuiltinTemplateId
 * @typedef {import('./types.js').ClientOptions} ClientOptions
 * @typedef {import('./types.js').RequestOptions} RequestOptions
 * @typedef {import('./types.js').VirtualTextFile} VirtualTextFile
 * @typedef {import('./types.js').VirtualBase64Asset} VirtualBase64Asset
 * @typedef {import('./types.js').VirtualBinaryAsset} VirtualBinaryAsset
 * @typedef {import('./types.js').RenderFormatOptions} RenderFormatOptions
 * @typedef {import('./types.js').CompileRequest} CompileRequest
 * @typedef {import('./types.js').MultipartCompileRequest} MultipartCompileRequest
 * @typedef {import('./types.js').RenderTemplateRequest} RenderTemplateRequest
 * @typedef {import('./types.js').RenderResult} RenderResult
 * @typedef {import('./types.js').TemplateInfo} TemplateInfo
 * @typedef {import('./types.js').HealthResponse} HealthResponse
 * @typedef {import('./types.js').ProblemDetails} ProblemDetails
 */
export { DEFAULT_BASE_URL, DEFAULT_TIMEOUT_MS, TypstZeroClient } from './client.js';
export { TypstZeroError, parseRetryAfter } from './errors.js';
