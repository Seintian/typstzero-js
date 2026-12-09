# `@typstzero/client`

Official zero-dependency JavaScript & TypeScript client SDK for the **[TypstZero](https://typstzero.dev)** zero-retention PDF, archival PDF/A-2b, and PNG compilation API.

- **Zero runtime dependencies** — built purely on Web Standards (`fetch`, `FormData`, `Blob`, `Uint8Array`, `AbortSignal`).
- **Universal runtime support** — works out of the box in **Node.js 18+**, **Deno**, **Bun**, and **Cloudflare Workers**.
- **First-class TypeScript support** — strictly checked via `// @ts-check` with bundled `.d.ts` declarations.
- **Zero-Base64 multipart uploads** — native `compileMultipart()` for multi-file Typst projects and binary PNG/JPEG assets.
- **Typed RFC 9457 errors** — every non-2xx API error maps to `TypstZeroError` (`status`, `code`, `detail`, `requestId`, `retryAfter`).

## Installation

```bash
npm install @typstzero/client
```

## Quickstart

### 1. Render a Built-In Template (`POST /v1/render/{template_id}`)

```ts
import { writeFile } from 'node:fs/promises';
import { TypstZeroClient, TypstZeroError } from '@typstzero/client';

const client = new TypstZeroClient({
  apiKey: process.env.TYPSTZERO_KEY,
});

try {
  const result = await client.renderTemplate('invoice-eu', {
    format: 'pdf-a2b',
    data: {
      seller_name: 'Example Seller Ltd.',
      buyer_name: 'Example Customer',
      invoice_number: 'INV-2026-042',
      currency: 'EUR',
      subtotal: '29.00',
      vat_rate: '22',
      vat_amount: '6.38',
      total: '35.38',
    },
  });

  await writeFile('invoice.pdf', result.bytes);
  console.log({
    pages: result.pages,
    quotaRemaining: result.quotaRemaining,
    renderMs: result.renderMs,
    requestId: result.requestId,
  });
} catch (err) {
  if (err instanceof TypstZeroError) {
    console.error({
      status: err.status,
      code: err.code,
      detail: err.detail,
      requestId: err.requestId,
      retryAfter: err.retryAfter,
    });
  }
  throw err;
}
```

### 2. Compile Multi-File Typst Projects via `multipart/form-data` (Zero Base64)

```ts
import { readFile } from 'node:fs/promises';
import { TypstZeroClient } from '@typstzero/client';

const client = new TypstZeroClient({ apiKey: process.env.TYPSTZERO_KEY });
const logo = await readFile('./logo.png');

const report = await client.compileMultipart({
  main: [
    '#import "styles/theme.typ": accent',
    '#set text(fill: accent)',
    '= Quarterly Report',
    '#image("assets/logo.png", width: 3cm)',
  ].join('\n'),
  data: { quarter: 'Q4 2026' },
  files: [{ path: 'styles/theme.typ', content: '#let accent = rgb("#112233")\n' }],
  assets: [{ path: 'assets/logo.png', data: logo, contentType: 'image/png' }],
  options: { format: 'pdf' },
});
```

### 3. Compile via JSON (`POST /v1/compile`)

```ts
const png = await client.compile({
  source: '= Hello TypstZero',
  format: 'png',
  dpi: 144,
  page: 1,
});
```

### 4. Public Endpoints (No API Key Required)

```ts
const publicClient = new TypstZeroClient();
const templates = await publicClient.listTemplates();
const health = await publicClient.healthz();
```

## API Reference

### `new TypstZeroClient(options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `apiKey` | `string` | `undefined` | TypstZero API key (`tz_live_...`), sent strictly in `Authorization: Bearer <key>`. |
| `baseUrl` | `string` | `https://api.typstzero.dev` | API base URL (`https:` or `http:` only). |
| `timeoutMs` | `number` | `30000` | Default per-request timeout in milliseconds. |
| `fetch` | `typeof fetch` | `globalThis.fetch` | Optional custom `fetch` implementation. |
| `defaultHeaders` | `Record<string, string>` | `{}` | Optional extra headers merged into every request. |

### Methods

- `client.compile(request, options?)` → `Promise<RenderResult>`
- `client.compileMultipart(request, options?)` → `Promise<RenderResult>`
- `client.renderTemplate(templateId, request?, options?)` → `Promise<RenderResult>`
- `client.listTemplates(options?)` → `Promise<TemplateInfo[]>`
- `client.healthz(options?)` → `Promise<HealthResponse>`
- `client.readyz(options?)` → `Promise<HealthResponse>`

## Security

- API keys are transmitted exclusively in the `Authorization` header and are never placed in URL query parameters or error messages.
- Report security issues privately per [SECURITY.md](./SECURITY.md).

## License

Dual-licensed under either [MIT](./LICENSE-MIT) or [Apache-2.0](./LICENSE-APACHE), at your option.
