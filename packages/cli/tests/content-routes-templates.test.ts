/**
 * content-routes on each backend (BP-E6380E).
 *
 * The module installs at app/[lang]/content/, outside the (authenticated)
 * route group, so it does not inherit that group's DaaSProviderWrapper. Its
 * layout must mount the provider itself (reusing one a parent already
 * mounted), or on an Engine project every call goes out with no token and
 * fails with 401 "No token provided.".
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import type { Registry } from '../src/resolver.js';
import { libForBackend } from '../src/utils/project-backend.js';

const root = path.resolve(__dirname, '..', '..');
const registry = JSON.parse(fs.readFileSync(path.join(root, 'registry.json'), 'utf8')) as Registry;
const layout = fs.readFileSync(path.join(__dirname, '..', 'templates', 'app', 'content', 'layout.tsx'), 'utf8');

describe('content-routes', () => {
  test('keeps its install paths, so existing projects are not moved', () => {
    const targets = registry.lib['content-routes'].files.map((f) => f.target);
    expect(targets).toEqual([
      'app/[lang]/content/layout.tsx',
      'app/[lang]/content/page.tsx',
      'app/[lang]/content/[collection]/page.tsx',
      'app/[lang]/content/[collection]/[id]/page.tsx',
    ]);
  });

  test('its layout mounts DaaSProviderWrapper unless a provider is already mounted', () => {
    expect(layout).toContain("import { DaaSProviderWrapper } from '@/components/DaaSProviderWrapper';");
    expect(layout).toContain("import { useDaaSContextOptional } from '@/lib/buildpad/services';");
    expect(layout).toMatch(/existing \? shell : <DaaSProviderWrapper>\{shell\}<\/DaaSProviderWrapper>/);
    // useCollections must run inside the provider, i.e. in the inner component.
    const outer = layout.slice(layout.indexOf('export default function'), layout.indexOf('function ContentShell'));
    expect(outer).not.toContain('useCollections');
  });

  test('does not nest AuthenticatedShell around ContentLayout', () => {
    expect(layout).not.toMatch(/import .*AuthenticatedShell/);
  });

  test.each(['supabase', 'engine'] as const)('gets DaaSProviderWrapper through api-routes on %s', (backend) => {
    const deps = registry.lib['content-routes'].internalDependencies ?? [];
    expect(deps).toContain('api-routes');
    const lib = libForBackend('api-routes', registry, backend);
    const wrapper = registry.lib[lib].files.find((f) => f.target === 'components/DaaSProviderWrapper.tsx');
    expect(wrapper?.source).toBe(
      backend === 'engine'
        ? 'cli/templates/components/DaaSProviderWrapperEngine.tsx'
        : 'cli/templates/components/DaaSProviderWrapper.tsx',
    );
  });
});
