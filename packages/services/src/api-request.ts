/**
 * API Request Helper
 *
 * Makes requests directly to the DaaS backend.
 * The browser calls DaaS directly — no proxy routes are used.
 * Configure via DaaSProvider (React) or setGlobalDaaSConfig (non-React).
 *
 * CORS is handled on the DaaS side via the CORS_ORIGINS environment variable.
 */

import { buildApiUrl, getApiHeadersAsync, getGlobalDaaSConfig, type DaaSConfig } from './daas-context';

export interface ApiRequestOptions extends RequestInit {
  /** Optional DaaS config override */
  daasConfig?: DaaSConfig | null;
  /** Called with the OK response before its body is read (e.g. to read `ETag`). */
  onResponse?: (response: Response) => void;
}

/**
 * What `apiRequest` throws for a response that is not OK.
 *
 * `message` is the backend's own sentence (`detail`, e.g. the Engine's
 * "Validation failed for email: Enter a valid email") so a stock component
 * that shows `err.message` never shows a raw JSON body. When the body carries
 * no sentence it falls back to `API error: <status> - <body>`, which is
 * always kept in `raw`. `status`, `body`, `code`, `errors` and `fields` give
 * the parts without parsing.
 */
export class ApiRequestError extends Error {
  /** HTTP status of the response. */
  readonly status: number;
  /** The response body as text. */
  readonly body: string;
  /**
   * The `errors` array of a DaaS error body
   * (`{ errors: [{ message, extensions: { code, field } }] }`), when it has one.
   */
  readonly errors?: unknown[];
  /**
   * The backend's own sentence: the first `errors[].message`, else the body's
   * `error`, else its `message`; null when the body carries none of them
   * (not JSON, or another shape).
   */
  readonly detail: string | null;
  /**
   * Why the request probably failed, when the cause is on the app's side
   * rather than the backend's (e.g. no DaaSProvider is mounted); else null.
   */
  hint: string | null = null;
  /** `API error: <status> - <body>`, the text older callers parsed. */
  readonly raw: string;
  /** `extensions.code` of the first error, when there is one. */
  readonly code: string | null;
  /**
   * Per-field failures of a `FIELD_VALIDATION_FAILED` answer
   * (`extensions.fields[]`), else `[]`.
   */
  readonly fields: Array<{ field: string; rule: string; message: string }>;

  constructor(status: number, body: string) {
    super(`API error: ${status} - ${body}`);
    // Keeps `instanceof` true when the class is compiled down to ES5.
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'ApiRequestError';
    this.status = status;
    this.body = body;

    let parsed: unknown = null;
    try {
      parsed = JSON.parse(body);
    } catch {
      // Not JSON: no fields to read.
    }
    const record = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    if (Array.isArray(record.errors)) this.errors = record.errors;
    const first = this.errors?.[0] as { message?: unknown } | undefined;
    const candidates = [first?.message, record.error, record.message];
    const sentence = candidates.find((c): c is string => typeof c === 'string' && c.trim() !== '');
    this.detail = sentence ?? null;
    this.raw = `API error: ${status} - ${body}`;
    const ext = (first as { extensions?: { code?: unknown; fields?: unknown } } | undefined)?.extensions;
    this.code = typeof ext?.code === 'string' ? ext.code : null;
    this.fields = [];
    for (const e of this.errors ?? []) {
      const list = (e as { extensions?: { fields?: unknown } } | null)?.extensions?.fields;
      if (!Array.isArray(list)) continue;
      for (const f of list as Array<Record<string, unknown>>) {
        if (!f || typeof f.field !== 'string' || !f.field) continue;
        this.fields.push({
          field: f.field,
          rule: typeof f.rule === 'string' ? f.rule : 'validation',
          message: typeof f.message === 'string' ? f.message : '',
        });
      }
    }
    if (this.detail) this.message = this.detail;
  }
}

/** Explains a 401 from a request made while no DaaSProvider was mounted. */
export const NO_PROVIDER_HINT =
  'No DaaSProvider is mounted, so this request was sent without a session token. ' +
  'The page is probably outside the authenticated layout (app/[lang]/(authenticated)/layout.tsx): ' +
  'wrap it, or its layout, in <DaaSProviderWrapper>.';

let warnedNoProvider = false;
function warnNoProvider(path: string) {
  if (warnedNoProvider) return;
  warnedNoProvider = true;
  console.error(`[buildpad] ${path} returned 401. ${NO_PROVIDER_HINT}`);
}

/** Test helper: lets the next no-provider 401 log again. */
export function resetNoProviderWarning() {
  warnedNoProvider = false;
}

/**
 * Make a request directly to the DaaS backend.
 * Automatically resolves the full DaaS URL and includes the auth token.
 */
export async function apiRequest<T = unknown>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { daasConfig, onResponse, ...fetchOptions } = options;

  // Build full DaaS URL from path (e.g. /api/items/orders → https://daas.example.com/api/items/orders)
  const url = buildApiUrl(path, daasConfig);

  // Get auth headers (async — resolves dynamic Supabase JWT if needed)
  const headers = await getApiHeadersAsync(daasConfig);
  
  let response = await fetch(url, {
    ...fetchOptions,
    headers: {
      ...headers,
      ...fetchOptions.headers,
    },
  });

  // An expired or missing session token gets a 401. Get a new token once and retry, instead of
  // failing until the person reloads the page. Never for a static token.
  const effectiveConfig = daasConfig ?? getGlobalDaaSConfig();
  if (response.status === 401 && !effectiveConfig?.token && effectiveConfig?.renewToken) {
    const renewed = await effectiveConfig.renewToken();
    if (renewed) {
      response = await fetch(url, {
        ...fetchOptions,
        headers: {
          ...headers,
          ...fetchOptions.headers,
          Authorization: `Bearer ${renewed}`,
        },
      });
    }
  }

  if (!response.ok) {
    const error = await response.text();
    const apiError = new ApiRequestError(response.status, error);
    // No config at all means no DaaSProvider has mounted (and none was passed), so the call went
    // out with no token. Name that cause instead of leaving a bare "No token provided." 401.
    if (response.status === 401 && !effectiveConfig) {
      apiError.hint = NO_PROVIDER_HINT;
      warnNoProvider(path);
    }
    throw apiError;
  }

  onResponse?.(response);

  // Handle 204 No Content (e.g. DELETE responses)
  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text);
}
