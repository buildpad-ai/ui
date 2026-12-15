import {
  DEFAULT_TOKEN_KIND,
  isNewToken,
  tokenKindNotices,
  withTokenKind,
} from '../system-token/systemTokenKind';

describe('withTokenKind', () => {
  it('sends token_kind beside a new token', () => {
    expect(withTokenKind({ token: 'abc123', first_name: 'A' }, 'data')).toEqual({
      token: 'abc123',
      first_name: 'A',
      token_kind: 'data',
    });
    expect(withTokenKind({ token: 'abc123' }, 'mcp')).toEqual({ token: 'abc123', token_kind: 'mcp' });
  });

  it('defaults to a Data API token', () => {
    expect(DEFAULT_TOKEN_KIND).toBe('data');
  });

  it('omits token_kind when the token is unchanged (not in the save)', () => {
    const changes = { first_name: 'A' };
    expect(withTokenKind(changes, 'data')).toBe(changes);
  });

  it('omits token_kind when the token is cleared or is the saved mask', () => {
    expect(withTokenKind({ token: null }, 'data')).toEqual({ token: null });
    expect(withTokenKind({ token: '' }, 'data')).toEqual({ token: '' });
    expect(withTokenKind({ token: '**********' }, 'data')).toEqual({ token: '**********' });
  });

  it('drops a stray token_kind that has no token beside it', () => {
    expect(withTokenKind({ first_name: 'A', token_kind: 'mcp' }, 'data')).toEqual({ first_name: 'A' });
  });

  it('honours another token field name', () => {
    expect(withTokenKind({ api_key: 'k' }, 'data', 'api_key')).toEqual({ api_key: 'k', token_kind: 'data' });
  });
});

describe('isNewToken', () => {
  it('is a non-empty string that is not the mask', () => {
    expect(isNewToken('abc')).toBe(true);
    expect(isNewToken('**********')).toBe(false);
    expect(isNewToken(null)).toBe(false);
    expect(isNewToken('  ')).toBe(false);
  });
});

describe('tokenKindNotices', () => {
  const base = { fresh: false, saved: false, kind: 'data' as const, holdsAdminAccess: false };

  it('states the chosen kind after a fresh generate', () => {
    expect(tokenKindNotices({ ...base, fresh: true })).toEqual(['chosenData']);
    expect(tokenKindNotices({ ...base, fresh: true, kind: 'mcp' })).toEqual(['chosenMcp']);
  });

  it('says a saved token kind cannot be shown', () => {
    expect(tokenKindNotices({ ...base, saved: true })).toEqual(['savedUnknown']);
  });

  it('warns when the account holds administrator access', () => {
    expect(tokenKindNotices({ ...base, fresh: true, holdsAdminAccess: true })).toEqual(['chosenData', 'adminWarning']);
    expect(tokenKindNotices({ ...base, saved: true, holdsAdminAccess: true })).toEqual(['savedUnknown', 'adminWarning']);
    expect(tokenKindNotices({ ...base, holdsAdminAccess: true })).toEqual(['adminWarning']);
  });

  it('says nothing for a non-admin with no token', () => {
    expect(tokenKindNotices(base)).toEqual([]);
  });
});
