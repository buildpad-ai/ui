/**
 * Authenticated Route-Group Layout
 *
 * Wraps the pages under app/[lang]/(authenticated)/ (e.g. /select-scope and
 * the route modules: /files, /users, /forms, /workflows, /cron, ...) with
 * DaaSProvider and ScopeProvider, and with CollectionsRelationalProvider, which
 * supplies CollectionForm / CollectionList / VForm to relational fields
 * (ListO2M, ListM2M, ListM2A) rendered outside a CollectionForm -- e.g. a
 * standalone <VForm> or <ListO2M> on one of your pages. It loads those
 * components on demand, so pages that never open a relational dialog do not
 * bundle them. Without it such fields show an alert and hide create / select /
 * edit.
 *
 * The content module (/content/*) installs at app/[lang]/content/, outside
 * this group, and mounts DaaSProviderWrapper itself in its own layout.
 *
 * This layout lives at  app/(authenticated)/layout.tsx  so that it mounts
 * fresh every time a user logs in and unmounts cleanly on logout.
 *
 * Why NOT in the root layout (app/layout.tsx):
 *   Next.js root layouts NEVER unmount during client-side navigation.
 *   If DaaSProvider lived there it would persist across logout → login
 *   cycles, causing stale-token 401 errors (Bug 22).
 *
 * @buildpad/origin: app/authenticated-layout
 * @buildpad/version: 1.0.0
 */

import { DaaSProviderWrapper } from "@/components/DaaSProviderWrapper";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { CollectionsRelationalProvider } from "@/components/ui/collections-relational-provider";
import type { ReactNode } from "react";

export default function AuthenticatedLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  // AuthenticatedShell renders the app chrome (header, sidebar nav, profile
  // menu) around every authenticated page. It uses sensible defaults (a single
  // "Home" nav item + the NEXT_PUBLIC_APP_NAME brand) so a fresh project works
  // out of the box. To customize, create a "use client" wrapper that passes
  // `navItems` / `brand` to <AuthenticatedShell> and render that here — see
  // https://buildpad.dev/app-shell. (For the schema-driven content browser,
  // use ContentLayout under its own /content route instead.)
  return (
    <DaaSProviderWrapper>
      <CollectionsRelationalProvider>
        <AuthenticatedShell>{children}</AuthenticatedShell>
      </CollectionsRelationalProvider>
    </DaaSProviderWrapper>
  );
}
