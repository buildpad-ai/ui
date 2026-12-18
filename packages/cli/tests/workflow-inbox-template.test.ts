/**
 * The stock /workflow-inbox page passes default record columns (WF-07).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const page = fs.readFileSync(path.join(__dirname, '..', 'templates', 'app', 'workflow-inbox', 'page.tsx'), 'utf8');

describe('workflow-inbox page template', () => {
  test('passes default fields with labels, filters and bulk reassign', () => {
    expect(page).toMatch(/const INBOX_FIELDS = \['date_created'\]/);
    expect(page).toContain('fields={INBOX_FIELDS}');
    expect(page).toContain('fieldLabels={INBOX_FIELD_LABELS}');
    expect(page).toContain('showFilters');
    expect(page).toContain('enableBulkReassign');
  });
});
