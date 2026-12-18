'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@buildpad/services';
import type { FormActionRequest, FormActionResponse } from '@buildpad/types';

/**
 * Form actions (SG Enable FB-03): `POST /api/form-actions/{service}` runs a
 * custom service marked `form_action: true` with the caller's identity and
 * returns values to write back into the form. Credentials live in the
 * service's environment and never reach the browser.
 *
 * @package @buildpad/hooks
 */

/** A form action failed. `code` is the Engine's error code when it sent one. */
export class FormActionError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  /** The field the service named in `$error.field` (extensions.field), when it named one. */
  readonly field: string | null;
  constructor(message: string, status: number | null, code: string | null, field: string | null = null) {
    super(message);
    this.name = 'FormActionError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

/** The parts of an `ApiRequestError` this hook reads (duck-typed: not every install exports the class). */
interface HttpErrorLike {
  status?: unknown;
  errors?: unknown[];
  detail?: unknown;
  message?: unknown;
}

function errorField(err: HttpErrorLike): string | null {
  const first = err.errors?.[0] as { extensions?: { field?: unknown } } | undefined;
  const field = first?.extensions?.field;
  return typeof field === 'string' && field ? field : null;
}

function errorCode(err: HttpErrorLike): string | null {
  const first = err.errors?.[0] as { extensions?: { code?: unknown } } | undefined;
  const code = first?.extensions?.code;
  return typeof code === 'string' ? code : null;
}

/** Call a form action. Throws `FormActionError`. */
export async function callFormAction(
  service: string,
  body: FormActionRequest,
): Promise<Record<string, unknown>> {
  try {
    const res = await apiRequest<FormActionResponse | null>(
      `/api/form-actions/${encodeURIComponent(service)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    const values = res?.values;
    return values && typeof values === 'object' && !Array.isArray(values) ? values : {};
  } catch (err) {
    const e = (err ?? {}) as HttpErrorLike;
    const message =
      typeof e.detail === 'string' && e.detail
        ? e.detail
        : err instanceof Error
          ? err.message
          : String(err);
    throw new FormActionError(
      message,
      typeof e.status === 'number' ? e.status : null,
      errorCode(e),
      errorField(e),
    );
  }
}

export interface UseFormActionReturn {
  /** Service name currently running, or null. */
  running: string | null;
  call: (service: string, body: FormActionRequest) => Promise<Record<string, unknown>>;
}

/** Track which form action is running. */
export function useFormAction(): UseFormActionReturn {
  const [running, setRunning] = useState<string | null>(null);
  const call = useCallback(async (service: string, body: FormActionRequest) => {
    setRunning(service);
    try {
      return await callFormAction(service, body);
    } finally {
      setRunning(null);
    }
  }, []);
  return { running, call };
}

/**
 * Names of the active custom services marked `form_action` (what an API
 * group may call), from `GET /api/services?status=active`. Needs read on
 * `daas_custom_services`; throws otherwise.
 */
export async function fetchFormActionServices(): Promise<string[]> {
  const res = await apiRequest<{ data?: Array<{ name?: unknown; status?: unknown; form_action?: unknown }> } | null>(
    '/api/services?status=active&limit=500',
  );
  return (res?.data ?? [])
    .filter((s) => s.form_action === true && (s.status == null || s.status === 'active'))
    .map((s) => String(s.name ?? ''))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

/**
 * The form-action services for a picker. `services` stays null while loading
 * and when the list cannot be read (the caller then falls back to free text).
 */
export function useFormActionServices(enabled = true): { services: string[] | null; error: string | null } {
  const [services, setServices] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchFormActionServices()
      .then((list) => {
        if (!cancelled) setServices(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return { services, error };
}
