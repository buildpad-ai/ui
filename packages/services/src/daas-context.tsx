'use client';

import { createContext, useContext, useMemo, useState, useEffect, useCallback, type ReactNode } from 'react';

/**
 * DaaS Configuration
 *
 * Configuration for direct DaaS API access.
 * The browser calls the DaaS backend directly — no Next.js proxy needed.
 * CORS is handled on the DaaS side via the CORS_ORIGINS env variable.
 *
 * Authentication: provide a static `token` (Storybook/testing) or a `getToken`
 * async callback (Next.js apps using Supabase session JWT).
 */
export interface DaaSConfig {
  /** DaaS API base URL, e.g. https://xxx.buildpad-daas.xtremax.com */
  url: string;
  /** Static auth token — for Storybook or programmatic access only. */
  token?: string;
  /**
   * Async function to retrieve the current auth token dynamically.
   * Use in Next.js apps: `() => supabase.auth.getSession().then(s => s.data.session?.access_token ?? null)`
   * Refreshed on mount and whenever `onAuthChange` is triggered.
   * If both `token` and `getToken` are provided, `token` takes precedence.
   */
  getToken?: () => Promise<string | null>;
  /**
   * Async function to get a NEW token after DaaS rejected the current one with 401.
   * `apiRequest` calls it once and retries the request with the result. Use it when the
   * browser's session can run out while the server still has a valid one (an idle tab):
   * fetch the token from a route that reads the server session. Return null when there is
   * no session; the request then fails with the original 401.
   */
  renewToken?: () => Promise<string | null>;
  /**
   * Async function to provide extra request headers for every DaaS call.
   * Use for scope-based RBAC: inject `X-Resource-Uri` from the active tenant cookie.
   * @example
   * ```ts
   * getHeaders: async () => {
   *   const raw = document.cookie.split('; ').find(r => r.startsWith('daas_resource_uri='))?.split('=')[1];
   *   return raw ? { 'X-Resource-Uri': decodeURIComponent(raw) } : {};
   * }
   * ```
   */
  getHeaders?: () => Promise<Record<string, string>>;
  /**
   * The app name in `X-Buildpad-Client: <app>/<version>`. Defaults to
   * `NEXT_PUBLIC_APP_NAME`, else `buildpad-app`. The version is
   * `clientVersion`, else `NEXT_PUBLIC_APP_VERSION`, else `unknown`.
   */
  clientName?: string;
  clientVersion?: string;
  /**
   * When to send `X-Buildpad-Client`. Default `'auto'`: on a same-origin
   * request (the app's own proxy, server-side calls) always, and on a
   * cross-origin call to the DaaS only when it is set to `true`, because a
   * browser drops a cross-origin request at preflight when the backend's CORS
   * allow-list does not name the header. `false` never sends it.
   */
  sendClientHeader?: boolean | 'auto';
}

/** The request header that names the calling app and its version. */
export const BUILDPAD_CLIENT_HEADER = 'X-Buildpad-Client';

/** `<app>/<version>` for X-Buildpad-Client, from the config or the NEXT_PUBLIC_ env. */
export function buildpadClientValue(config?: DaaSConfig | null): string {
  const env = typeof process !== 'undefined' ? process.env : ({} as Record<string, string | undefined>);
  const name = config?.clientName || env.NEXT_PUBLIC_APP_NAME || 'buildpad-app';
  const version = config?.clientVersion || env.NEXT_PUBLIC_APP_VERSION || 'unknown';
  return `${name}/${version}`;
}

function sameOriginAsPage(url: string | undefined): boolean {
  if (typeof window === 'undefined' || !window.location) return true; // server side: no CORS
  if (!url) return true; // relative paths go to the page's own origin
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/** Whether X-Buildpad-Client goes on a request for this config (see `sendClientHeader`). */
export function shouldSendClientHeader(config?: DaaSConfig | null): boolean {
  const mode = config?.sendClientHeader ?? 'auto';
  if (mode === false) return false;
  if (mode === true) return true;
  return sameOriginAsPage(config?.url);
}

function addClientHeader(headers: Record<string, string>, config?: DaaSConfig | null) {
  if (shouldSendClientHeader(config)) headers[BUILDPAD_CLIENT_HEADER] = buildpadClientValue(config);
}

/**
 * Authenticated user from DaaS
 */
export interface DaaSUser {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  avatar: string | null;
  status: string;
  role: string | null;
  admin_access: boolean;
  language?: string;
  theme?: string;
}

/**
 * DaaS Context Value
 */
export interface DaaSContextValue {
  /** DaaS configuration */
  config: DaaSConfig | null;
  /** Build full DaaS URL for a path (always direct, never proxy) */
  buildUrl: (path: string) => string;
  /** Get synchronous auth headers using the currently-stored token */
  getHeaders: () => Record<string, string>;
  /** Async: refresh the stored token by calling config.getToken() */
  refreshToken: () => Promise<void>;
  /** Current authenticated user (null if not authenticated) */
  user: DaaSUser | null;
  /** Whether user is admin */
  isAdmin: boolean;
  /** Whether auth is loading */
  authLoading: boolean;
  /** Auth error if any */
  authError: string | null;
  /** Refresh current user */
  refreshUser: () => Promise<void>;
  /**
   * True when the browser is calling DaaS directly (always true inside DaaSProvider).
   * Equivalent to `config !== null`. Kept for backwards-compatibility with hooks
   * that branch on direct-mode vs proxy-mode.
   */
  isDirectMode: boolean;
}

const DaaSContext = createContext<DaaSContextValue | null>(null);

/**
 * DaaSProvider Props
 */
export interface DaaSProviderProps {
  /** DaaS configuration. URL falls back to `NEXT_PUBLIC_BUILDPAD_DAAS_URL` env var. */
  config?: DaaSConfig | null;
  /** Auto-fetch user on mount (default: true) */
  autoFetchUser?: boolean;
  /** Callback when user is authenticated */
  onAuthenticated?: (user: DaaSUser) => void;
  /** Callback when auth fails */
  onAuthError?: (error: Error) => void;
  children: ReactNode;
}

/**
 * DaaSProvider
 *
 * Configures global DaaS URL and authentication for all services and components.
 * The browser calls DaaS directly — no proxy routes are used.
 *
 * @example
 * ```tsx
 * // In Next.js app layout (Supabase JWT)
 * import { createBrowserClient } from '@supabase/ssr';
 * const supabase = createBrowserClient(
 *   process.env.NEXT_PUBLIC_SUPABASE_URL!,
 *   process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
 * );
 *
 * <DaaSProvider
 *   config={{
 *     url: process.env.NEXT_PUBLIC_BUILDPAD_DAAS_URL!,
 *     getToken: () => supabase.auth.getSession().then(({ data }) => data.session?.access_token ?? null),
 *   }}
 * >
 *   <App />
 * </DaaSProvider>
 *
 * // In Storybook or testing with static token
 * <DaaSProvider
 *   config={{ url: 'https://xxx.buildpad-daas.xtremax.com', token: 'your-static-token' }}
 * >
 *   <VForm collection="articles" />
 * </DaaSProvider>
 * ```
 */
export function DaaSProvider({
  config,
  children,
  autoFetchUser = true,
  onAuthenticated,
  onAuthError,
}: DaaSProviderProps) {
  // Resolve URL: from prop or from env var
  const resolvedUrl = config?.url ?? (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_BUILDPAD_DAAS_URL : undefined) ?? null;

  // Token storage: static token wins; otherwise dynamic from getToken()
  const [dynamicToken, setDynamicToken] = useState<string | null>(null);
  const effectiveToken = config?.token ?? dynamicToken;

  const [user, setUser] = useState<DaaSUser | null>(null);
  // Start in the loading state when we will auto-fetch the user, so consumers
  // never briefly observe (authLoading=false, user=null) — which reads as
  // "signed out" — before the initial /api/users/me request has even started.
  const [authLoading, setAuthLoading] = useState(autoFetchUser);
  const [authError, setAuthError] = useState<string | null>(null);

  /** Refresh the stored dynamic token */
  const refreshToken = useCallback(async () => {
    if (config?.token) return; // static token — nothing to refresh
    if (!config?.getToken) return;
    const tok = await config.getToken();
    setDynamicToken(tok ?? null);
  }, [config]);

  // Initial token fetch
  useEffect(() => {
    refreshToken();
  }, [refreshToken]);

  // The stored token feeds the sync getHeaders() (useAuth, usePermissions, VForm). Read it again
  // when the tab comes back and every few minutes, so it never outlives a short-lived session token.
  useEffect(() => {
    if (config?.token || !config?.getToken || typeof window === 'undefined') return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshToken();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const timer = window.setInterval(() => void refreshToken(), 4 * 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.clearInterval(timer);
    };
  }, [config, refreshToken]);

  /** Build a full DaaS URL from a path like /api/items/orders */
  const buildUrl = useCallback((path: string): string => {
    if (resolvedUrl == null) {
      throw new Error(
        'DaaS URL is not configured. Set NEXT_PUBLIC_BUILDPAD_DAAS_URL or provide config.url to DaaSProvider.'
      );
    }
    const baseUrl = resolvedUrl.replace(/\/$/, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${baseUrl}${cleanPath}`;
  }, [resolvedUrl]);

  /** Sync headers using the currently-stored token */
  const getHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (effectiveToken) headers['Authorization'] = `Bearer ${effectiveToken}`;
    addClientHeader(headers, config ? { ...config, url: resolvedUrl ?? config.url } : config);
    return headers;
  }, [effectiveToken, config, resolvedUrl]);

  /** Fetch current user */
  const refreshUser = useCallback(async (): Promise<void> => {
    // '' is a valid base: same-origin requests through the app's /api proxy.
    if (resolvedUrl == null) return;
    try {
      setAuthLoading(true);
      setAuthError(null);

      const response = await fetch(buildUrl('/api/users/me'), {
        headers: getHeaders(),
        credentials: 'include',
      });

      if (!response.ok) {
        if (response.status === 401) { setUser(null); return; }
        throw new Error(`Authentication failed: ${response.status}`);
      }

      const data = await response.json();
      const userData = data.data || data;
      setUser(userData);
      onAuthenticated?.(userData);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      setAuthError(msg);
      setUser(null);
      onAuthError?.(err instanceof Error ? err : new Error(msg));
    } finally {
      setAuthLoading(false);
    }
  }, [resolvedUrl, buildUrl, getHeaders, onAuthenticated, onAuthError]);

  useEffect(() => {
    if (autoFetchUser && resolvedUrl != null) {
      refreshUser();
    } else {
      // Won't fetch (auto-fetch disabled or no URL) — don't leave authLoading stuck on.
      setAuthLoading(false);
    }
  }, [autoFetchUser, resolvedUrl, effectiveToken]); // re-run when token changes

  const value = useMemo<DaaSContextValue>(() => ({
    config: config ?? null,
    buildUrl,
    getHeaders,
    refreshToken,
    user,
    isAdmin: user?.admin_access ?? false,
    authLoading,
    authError,
    refreshUser,
    isDirectMode: true,
  }), [config, buildUrl, getHeaders, refreshToken, user, authLoading, authError, refreshUser]);

  // Sync config to global eagerly so non-React services (FieldsService, etc.)
  // have access before child useEffect hooks fire (React runs child effects first).
  const resolvedConfig = config ? { ...config, token: effectiveToken || config.token } : null;
  if (resolvedConfig) {
    setGlobalDaaSConfig(resolvedConfig);
  }
  // Note: We intentionally do NOT clear globalDaaSConfig on unmount.
  // React 18+ StrictMode double-invokes effects (mount → cleanup → mount),
  // and clearing during cleanup creates a window where child effects
  // (e.g. CollectionList.loadFieldsAndPermissions) read null config → 401.
  // The next DaaSProvider mount will overwrite the config anyway.

  return (
    <DaaSContext.Provider value={value}>
      {children}
    </DaaSContext.Provider>
  );
}

/**
 * Hook to access DaaS context.
 * Throws if used outside a DaaSProvider.
 */
export function useDaaSContext(): DaaSContextValue {
  const context = useContext(DaaSContext);
  if (!context) {
    throw new Error('useDaaSContext must be used inside a <DaaSProvider>. Wrap your root layout with DaaSProvider.');
  }
  return context;
}

/**
 * Hook to optionally access DaaS context.
 * Returns null when used outside a DaaSProvider instead of throwing.
 * Use this in components that can work both with and without a DaaSProvider.
 */
export function useDaaSContextOptional(): DaaSContextValue | null {
  return useContext(DaaSContext);
}

/**
 * Hook to check if DaaS is configured and ready.
 */
export function useIsDaaSReady(): boolean {
  const context = useContext(DaaSContext);
  return Boolean(context?.config?.url ?? process.env.NEXT_PUBLIC_BUILDPAD_DAAS_URL);
}

// ---------------------------------------------------------------------------
// Global (non-React) helpers — for services called outside React components
// ---------------------------------------------------------------------------

let globalDaaSConfig: DaaSConfig | null = null;

/** Set global DaaS config for non-React contexts (e.g. server actions, test setup) */
export function setGlobalDaaSConfig(config: DaaSConfig | null) {
  globalDaaSConfig = config;
}

/** Get global DaaS config */
export function getGlobalDaaSConfig(): DaaSConfig | null {
  return globalDaaSConfig;
}

/**
 * Build full DaaS URL for a path (non-React, reads global config or env var).
 * Path should include the full route, e.g. `/api/items/orders`.
 */
export function buildApiUrl(path: string, config?: DaaSConfig | null): string {
  const effectiveConfig = config ?? globalDaaSConfig;
  const baseUrl =
    effectiveConfig?.url ??
    (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_BUILDPAD_DAAS_URL : undefined);

  if (baseUrl == null) {
    throw new Error(
      'DaaS URL is not configured. Set NEXT_PUBLIC_BUILDPAD_DAAS_URL or call setGlobalDaaSConfig().'
    );
  }

  const cleanBase = baseUrl.replace(/\/$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Get auth headers for the given config (non-React, sync).
 * Returns Bearer token header if token is available in config.
 * For dynamic tokens (getToken callback), this returns no auth header —
 * use `getApiHeadersAsync` for reliable token access.
 */
export function getApiHeaders(config?: DaaSConfig | null): Record<string, string> {
  const effectiveConfig = config ?? globalDaaSConfig;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (effectiveConfig?.token) {
    headers['Authorization'] = `Bearer ${effectiveConfig.token}`;
  }
  addClientHeader(headers, effectiveConfig);
  return headers;
}

/**
 * Get auth headers async — calls `getToken()` callback if no static token.
 * Use this in services when dynamic JWT tokens are needed.
 */
export async function getApiHeadersAsync(config?: DaaSConfig | null): Promise<Record<string, string>> {
  const effectiveConfig = config ?? globalDaaSConfig;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  addClientHeader(headers, effectiveConfig);

  if (effectiveConfig?.token) {
    headers['Authorization'] = `Bearer ${effectiveConfig.token}`;
  } else if (effectiveConfig?.getToken) {
    const tok = await effectiveConfig.getToken();
    if (tok) headers['Authorization'] = `Bearer ${tok}`;
  }

  if (effectiveConfig?.getHeaders) {
    const extra = await effectiveConfig.getHeaders();
    Object.assign(headers, extra);
  }

  return headers;
}

/** @deprecated Use useDaaSContext() instead. Kept for backward compatibility. */
export function useIsDirectDaaSMode(): boolean {
  const context = useContext(DaaSContext);
  return Boolean(context);
}
