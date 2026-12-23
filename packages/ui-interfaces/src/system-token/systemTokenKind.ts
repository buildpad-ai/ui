/**
 * The kind of a static access token, and what the SystemToken field says
 * about it (opt-in `kindChoice`).
 *
 * The Engine stores a token written without `token_kind` as an MCP token, and
 * the item routes accept only a `data` token of an account holding no
 * administrator access (static-token-data-api). `token_kind` is write-only:
 * accepted only beside a token being written, never read back, and refused
 * (400) without one or as null. So the kind is chosen when a token is
 * generated and sent in the same request as that token, and never otherwise.
 *
 * Pure: no React, so the decisions are unit-tested (tests/vitest).
 */

import { isConcealedValue } from '@buildpad/utils';

export type TokenKind = 'data' | 'mcp';

/** A new token defaults to a Data API token: MCP tokens are normally issued by the Buildpad platform. */
export const DEFAULT_TOKEN_KIND: TokenKind = 'data';

/** Whether a value of the token field is a new token being written (not empty, not the saved mask). */
export function isNewToken(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && !isConcealedValue(value);
}

/**
 * The save payload with `token_kind` beside a new token. A save that does not
 * write a new token (unchanged, cleared, the mask) goes as it is: the Engine
 * refuses `token_kind` without a token.
 */
export function withTokenKind<T extends Record<string, unknown>>(
  changes: T,
  kind: TokenKind,
  tokenField = 'token',
): T | (T & { token_kind: TokenKind }) {
  if (!(tokenField in changes) || !isNewToken(changes[tokenField])) {
    if (!('token_kind' in changes)) return changes;
    // Never let a stray kind leave without its token.
    const rest: Record<string, unknown> = { ...changes };
    delete rest.token_kind;
    return rest as T;
  }
  return { ...changes, token_kind: kind };
}

export type TokenKindNotice = 'chosenData' | 'chosenMcp' | 'savedUnknown' | 'adminWarning';

/**
 * Which notices the field shows. `fresh` is a token generated on this page
 * and not yet saved; `saved` a stored token (the mask).
 */
export function tokenKindNotices(input: {
  fresh: boolean;
  saved: boolean;
  kind: TokenKind;
  holdsAdminAccess: boolean;
}): TokenKindNotice[] {
  const out: TokenKindNotice[] = [];
  if (input.fresh) out.push(input.kind === 'mcp' ? 'chosenMcp' : 'chosenData');
  else if (input.saved) out.push('savedUnknown');
  // Before a token exists too: it tells the person to pick another account.
  if (input.holdsAdminAccess) out.push('adminWarning');
  return out;
}
