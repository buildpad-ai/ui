import { describe, expect, it } from 'vitest';
import { formatLocalDateTime, humanizeWorkflowKey } from '../src';

describe('formatLocalDateTime', () => {
  it('formats in the given zone with a zone hint, and is empty for bad input', () => {
    const out = formatLocalDateTime('2026-12-16T07:20:00Z', 'en-US', 'Asia/Singapore');
    expect(out).toContain('Dec 16, 2026');
    expect(out).toContain('3:20');
    expect(out).toMatch(/GMT\+8|SGT/);
    expect(formatLocalDateTime(null)).toBe('');
    expect(formatLocalDateTime('nope')).toBe('');
  });
});

describe('humanizeWorkflowKey', () => {
  it('turns snake/kebab keys into words and keeps human names', () => {
    expect(humanizeWorkflowKey('send_to_review')).toBe('Send to review');
    expect(humanizeWorkflowKey('in-review')).toBe('In review');
    expect(humanizeWorkflowKey('triage')).toBe('Triage');
    expect(humanizeWorkflowKey('Reject')).toBe('Reject');
    expect(humanizeWorkflowKey('In Review')).toBe('In Review');
    expect(humanizeWorkflowKey(null)).toBe('');
  });
});
