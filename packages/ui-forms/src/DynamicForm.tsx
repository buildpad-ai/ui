/**
 * DynamicForm
 *
 * Runtime renderer for the Dynamic Form Builder. Loads a saved
 * `FormDefinition` by id (via `useFormDefinitions`) and renders the existing
 * `CollectionForm` with the definition overlaid onto the target collection's
 * live schema — reusing all existing rendering, validation, M2M handling,
 * permission enforcement, and condition evaluation unchanged.
 *
 * Used by both the fill page and `FormPreview`. For a scope-enabled target
 * collection the active scope URI (read from the `daas_resource_uri` cookie)
 * is passed as a create-time default value so the new item lands in the
 * correct tenant scope — unless DaaS permission presets already inject it
 * (presets remain authoritative; the default only fills an otherwise-empty
 * scope field on create).
 *
 * Published versions (all opt-in, nothing changes for a form never published):
 * - New submissions render the **current published version** (the
 *   highest-numbered version whose effective date has arrived) and fall back
 *   to the draft when there is none, or when the versions collection does not
 *   exist. `version` pins a number, or `'draft'`.
 * - New submissions are **stamped** with the form key and version number into
 *   the target collection's `fb_form_key` / `fb_form_version` columns — only
 *   when those columns exist.
 * - `readOnly` with an `itemId` renders the item **as filled**: from the
 *   version it was stamped with, every field disabled, no actions.
 * - `access="auto"` with an `itemId` renders the item from the version it
 *   was filled on, **editable or read-only according to the user's rights on
 *   that record** (the permission-by-state rules): editable when an update
 *   rule matches it, read-only when only a read rule does, refused when
 *   neither does. Fields the user may not write are read-only, fields they
 *   may not read are hidden. Rights come from `resolveItemRights` when given,
 *   else from the Engine's per-item rights endpoint
 *   (`GET /api/permissions/me/:collection/:id`), and only on a backend
 *   without that endpoint from `/permissions/me` worked out in the browser.
 *   The decision only narrows: the server still checks.
 * - A save the server refuses with `FIELD_VALIDATION_FAILED` (server-side
 *   field validation) shows each failing field's message next to the field.
 * - `enableDrafts` adds a **Save draft** button that stores the partly-filled
 *   answers (no validation) in `fb_submission_drafts` and restores them next
 *   time; the draft is deleted once the submission is made.
 * - A **parent link** (`definition.parent_link`) shows the parent field
 *   read-only and pre-fills it from `parentId` on create.
 * - **API integration groups** (`definition.api_groups`) add a button each
 *   that sends the current values to a server-side form action and writes
 *   back only the group's fields.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Center, Group, Loader, Paper, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconDeviceFloppy, IconLock } from '@tabler/icons-react';
import { CollectionForm } from '@buildpad/ui-collections';
import {
  useFormDefinitions,
  useFormSubmissionDrafts,
  useFormVersions,
} from '@buildpad/hooks';
import {
  FieldsService,
  ItemsService,
  PermissionsService,
  useBuildpadTranslations,
} from '@buildpad/services';
import {
  buildSubmissionStamp,
  DEFAULT_FORM_STAMP_FIELDS,
  formKeyOf,
  interpolate,
  pickCurrentVersion,
  toReadOnlyDefinition,
  parentDefaults,
  withParentField,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import { applyItemRights, dataFieldsOf, fetchItemRightsShared, rightsFromAccess, sharedRequest } from './item-rights';
import { ApiIntegrationGroup } from './ApiIntegrationGroup';
import type {
  FormDefinition,
  FormItemRights,
  FormStampFields,
  FormSubmissionDraft,
  FormVersion,
} from '@buildpad/types';

export interface DynamicFormProps {
  /** Item id of the saved definition in the definitions collection. */
  definitionId: string | number;
  /** Definitions collection name (default `fb_definitions`). */
  formsCollection?: string;
  /** Target-collection item id — switches the form to edit mode when provided. */
  itemId?: string | number;
  /** Called after a successful create/update. */
  onSuccess?: (data?: Record<string, unknown>) => void;
  /** Called when the form is cancelled. */
  onCancel?: () => void;
  /**
   * Field on the target collection that holds the scope URI when it is
   * scope-enabled. The active scope is injected here as a create-time default.
   * Default `'resource_uri'`.
   */
  scopeField?: string;
  /**
   * Inject the active scope URI as a create-time default on the target
   * collection (no-op when no active scope is set). Default `true`.
   */
  injectActiveScope?: boolean;
  /** Per-instance overrides of the dictionary strings (`forms` namespace). */
  translations?: DeepPartial<FormsTranslations>;
  /**
   * Which definition to render: `'current'` (default) — the current published
   * version, or the draft when none is published; `'draft'` — always the
   * draft; a number — that published version.
   */
  version?: number | 'current' | 'draft';
  /** Versions collection (default `fb_form_versions`). */
  versionsCollection?: string;
  /** Stamp columns on the target collection (default `fb_form_key` / `fb_form_version`). */
  stampFields?: FormStampFields;
  /**
   * Render the item read-only, from the version it was filled on. Needs
   * `itemId`. Default `false`.
   */
  readOnly?: boolean;
  /**
   * How an existing item (`itemId`) is shown. `'edit'` — editable, on the
   * current definition (the behaviour before this option); `'view'` — the same
   * as `readOnly`; `'auto'` — from the version it was filled on, editable or
   * read-only according to the user's rights on the record. Default `'edit'`
   * (or `'view'` when `readOnly` is set).
   */
  access?: 'edit' | 'view' | 'auto';
  /**
   * Resolve the user's rights on the item for `access="auto"`. Default: the
   * Engine's per-item rights endpoint (`fetchItemRights`); on a backend
   * without it, worked out from `/permissions/me` (`rightsFromAccess`).
   */
  resolveItemRights?: (args: {
    collection: string;
    itemId: string | number;
    item: Record<string, unknown>;
    definition: FormDefinition;
  }) => Promise<FormItemRights>;
  /** Offer "Save draft" for a new submission. Default `false`. */
  enableDrafts?: boolean;
  /** Submission-drafts collection (default `fb_submission_drafts`). */
  draftsCollection?: string;
  /**
   * The signed-in user's id: drafts are read with `user_created = <id>`.
   * Without it the drafts hook uses `$CURRENT_USER` (or reads /api/users/me).
   */
  currentUserId?: string | null;
  /**
   * Id of the parent record of a new submission, for a form with a parent
   * link (`definition.parent_link`): pre-filled into the parent field, which
   * is shown read-only (it cannot change once set).
   */
  parentId?: string | number;
  /** Called with the definition that was rendered and its version (null = the draft). */
  onResolved?: (info: { definition: FormDefinition; version: number | null; current: number | null }) => void;
}

/** Read the active scope URI from the `daas_resource_uri` cookie (browser only). */
function readActiveScopeUri(): string | null {
  if (typeof document === 'undefined') return null;
  const raw = document.cookie
    .split('; ')
    .find((row) => row.startsWith('daas_resource_uri='))
    ?.split('=')[1];
  return raw ? decodeURIComponent(raw) : null;
}

/** What the load resolved. */
interface Resolved {
  definition: FormDefinition;
  /** Version rendered (null = the draft). */
  version: number | null;
  /** Current published version (null = none). */
  current: number | null;
  /** Stamp values for a new submission. */
  stamp: Record<string, unknown>;
  /** The user's saved draft for this form. */
  draft: FormSubmissionDraft | null;
  /** Why the saved draft could not be read (the form still renders). */
  draftError: string | null;
  /** The user's rights on the item (`access="auto"` only). */
  rights: FormItemRights | null;
  /** The rights check failed (the item is then shown read-only). */
  rightsFailed: boolean;
}

/**
 * Render a saved form definition as a live create/edit form.
 */
export function DynamicForm({
  definitionId,
  formsCollection,
  itemId,
  onSuccess,
  onCancel,
  scopeField = 'resource_uri',
  injectActiveScope = true,
  translations,
  version = 'current',
  versionsCollection,
  stampFields,
  readOnly: readOnlyProp = false,
  access: accessProp,
  resolveItemRights,
  enableDrafts = false,
  draftsCollection,
  currentUserId,
  parentId,
  onResolved,
}: DynamicFormProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations);
  const { get } = useFormDefinitions(formsCollection);
  const versions = useFormVersions({ versionsCollection, formsCollection });
  const drafts = useFormSubmissionDrafts(draftsCollection);
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  // The "draft restored" notice at the top, until the user closes it.
  const [restoredDismissed, setRestoredDismissed] = useState(false);
  const valuesRef = useRef<Record<string, unknown>>({});
  const draftIdRef = useRef<string | undefined>(undefined);
  const isCreate = itemId == null;
  const access = accessProp ?? (readOnlyProp ? 'view' : 'edit');
  const auto = access === 'auto' && !isCreate;
  // Render from the stamped version: a read-only view, or the rights-aware view.
  const asFilled = !isCreate && (readOnlyProp || access === 'view' || auto);
  const readOnly = readOnlyProp || (access === 'view' && !isCreate);
  const keyCol = stampFields?.key ?? DEFAULT_FORM_STAMP_FIELDS.key;
  const versionCol = stampFields?.version ?? DEFAULT_FORM_STAMP_FIELDS.version;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = async (): Promise<Resolved> => {
      // Shared with the other cards of the page that show the same form.
      const draftDef = await sharedRequest(`definition:${formsCollection ?? ''}:${String(definitionId)}`, () =>
        get(definitionId),
      );
      const formKey = formKeyOf(draftDef);

      // Published versions — optional: a missing versions collection (or no
      // rights on it) means "not versioned" and the draft renders as before.
      let all: FormVersion[] = [];
      try {
        all = await sharedRequest(`versions:${versionsCollection ?? ''}:${String(draftDef.id ?? definitionId)}`, () =>
          versions.list(draftDef.id ?? definitionId),
        );
      } catch {
        all = [];
      }
      const currentVersion = pickCurrentVersion(all);
      const current = currentVersion?.version ?? null;

      let chosen: FormVersion | null = null;
      let item: Record<string, unknown> | null = null;
      if (asFilled) {
        // The version the item was filled on, from its stamp.
        try {
          item = (await new ItemsService(draftDef.target_collection).readOne(
            itemId as string | number,
            auto ? undefined : [keyCol, versionCol],
          )) as Record<string, unknown> | null;
          const stampedKey = item?.[keyCol];
          const stampedVersion = Number(item?.[versionCol]);
          if (Number.isFinite(stampedVersion) && stampedVersion > 0) {
            chosen =
              all.find((v) => v.version === stampedVersion && v.form_key === (stampedKey ?? formKey)) ??
              (await versions.getVersion(String(stampedKey ?? formKey), stampedVersion).catch(() => null));
          }
        } catch {
          // No stamp columns (or not readable): fall through to `version`.
        }
      }
      if (!chosen && typeof version === 'number') {
        chosen = all.find((v) => v.version === version) ?? null;
      } else if (!chosen && version === 'current' && !asFilled) {
        chosen = currentVersion;
      }

      const definition: FormDefinition = chosen
        ? { ...chosen.definition, id: draftDef.id, target_collection: draftDef.target_collection }
        : draftDef;
      const renderedVersion = chosen?.version ?? null;

      let stamp: Record<string, unknown> = {};
      let draft: FormSubmissionDraft | null = null;
      let draftError: string | null = null;
      if (isCreate && !readOnly) {
        try {
          const schema = await new FieldsService().readAll(draftDef.target_collection);
          stamp = buildSubmissionStamp(
            formKey,
            renderedVersion,
            schema.map((f) => f.field),
            stampFields,
          );
        } catch {
          stamp = {};
        }
        if (enableDrafts) {
          try {
            draft = await drafts.load(formKey, { userId: currentUserId });
          } catch (err) {
            // Shown on the form: a silent failure lost the user's draft.
            draftError = err instanceof Error ? err.message : String(err);
          }
        }
      }
      let rights: FormItemRights | null = null;
      let rightsFailed = false;
      if (auto) {
        try {
          if (!item) throw new Error('item not readable');
          if (resolveItemRights) {
            rights = await resolveItemRights({
              collection: draftDef.target_collection,
              itemId: itemId as string | number,
              item,
              definition,
            });
          } else {
            // The Engine's per-item answer (FB-12) when the backend has it.
            rights = await fetchItemRightsShared(draftDef.target_collection, itemId as string | number);
          }
          if (!rights) {
            // No per-item endpoint: work it out from /permissions/me.
            const all = await PermissionsService.getMyCollectionAccess();
            const fields = dataFieldsOf(definition);
            if (fields.length && definition.sections.some((s) => s.fields.some((f) => f.store === 'extras'))) {
              fields.push('extras');
            }
            rights = rightsFromAccess(
              all?.[draftDef.target_collection],
              item,
              fields,
              PermissionsService.isAdmin,
            );
          }
        } catch {
          // Unknown rights: show the record read-only, never editable.
          rights = { view: true, edit: false };
          rightsFailed = true;
        }
      }
      return { definition, version: renderedVersion, current, stamp, draft, draftError, rights, rightsFailed };
    };

    load()
      .then((r) => {
        if (cancelled) return;
        draftIdRef.current = r.draft?.id;
        setDraftSavedAt(r.draft?.date_updated ?? null);
        setResolved(r);
        onResolved?.({ definition: r.definition, version: r.version, current: r.current });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : t.dynamicForm.error.loadFailed,
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // The hooks' methods are stable per collection; re-run only when what is
    // rendered changes. The dictionary (`t`) only supplies the fallback
    // message — a locale change must not refetch the definition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [definitionId, formsCollection, versionsCollection, itemId, version, readOnly, access, enableDrafts, keyCol, versionCol, currentUserId]);

  // Create-time defaults: active scope, then the saved draft's answers, then
  // the stamp (a draft must not carry a stale stamp over the current one).
  const defaultValues = useMemo<Record<string, unknown> | undefined>(() => {
    if (!isCreate || readOnly) return undefined;
    const scope = injectActiveScope ? readActiveScopeUri() : null;
    const values: Record<string, unknown> = {
      ...(scope ? { [scopeField]: scope } : {}),
      ...(resolved?.draft?.data ?? {}),
      ...(resolved?.stamp ?? {}),
      ...(resolved ? parentDefaults(resolved.definition, parentId) : {}),
    };
    return Object.keys(values).length ? values : undefined;
  }, [isCreate, readOnly, injectActiveScope, scopeField, resolved, parentId]);

  // Read-only when asked, or when the rights check says the item is not editable.
  const viewOnly = readOnly || (auto && resolved?.rights?.edit !== true);

  const renderedDefinition = useMemo(() => {
    if (!resolved) return null;
    // A parent link's field is placed read-only: set on create, immutable after.
    const linked = withParentField(resolved.definition);
    if (auto && resolved.rights) return applyItemRights(linked, resolved.rights);
    return readOnly ? toReadOnlyDefinition(linked) : linked;
  }, [resolved, readOnly, auto]);

  const [apiFieldErrors, setApiFieldErrors] = useState<Record<string, string>>({});
  const handleValuesChange = useCallback((values: Record<string, unknown>) => {
    const before = valuesRef.current;
    valuesRef.current = values;
    // An edited field drops the form action's message under it.
    setApiFieldErrors((prev) => {
      const changed = Object.keys(prev).filter((f) => before?.[f] !== values[f]);
      if (changed.length === 0) return prev;
      const next = { ...prev };
      for (const f of changed) delete next[f];
      return next;
    });
  }, []);

  // API integration groups: values returned by a form action are written
  // into the form through `valuesPatch` (only the group's own fields).
  const apiGroups = renderedDefinition?.api_groups ?? [];
  const [valuesPatch, setValuesPatch] = useState<{ seq: number; values: Record<string, unknown> } | null>(null);
  const getValues = useCallback(
    () => ({ ...(defaultValues ?? {}), ...valuesRef.current }),
    [defaultValues],
  );
  // A service's `$error.field` refusal shows under that field until the
  // group runs again (or succeeds).
  const applyApiValues = useCallback((values: Record<string, unknown>) => {
    valuesRef.current = { ...valuesRef.current, ...values };
    setValuesPatch((prev) => ({ seq: (prev?.seq ?? 0) + 1, values }));
    setApiFieldErrors({});
  }, []);
  const showApiFieldError = useCallback((field: string, message: string) => {
    setApiFieldErrors({ [field]: message });
  }, []);

  const handleSaveDraft = useCallback(async () => {
    if (!resolved) return;
    setSavingDraft(true);
    try {
      const saved = await drafts.save({
        id: draftIdRef.current,
        form_key: formKeyOf(resolved.definition),
        form_version: resolved.version,
        data: valuesRef.current,
      });
      draftIdRef.current = saved.id;
      setDraftSavedAt(saved.date_updated ?? new Date().toISOString());
      notifications.show({
        color: 'green',
        title: t.formVersions.notify.draftSaved.title,
        message: t.formVersions.notify.draftSaved.message,
      });
    } catch (err) {
      notifications.show({
        color: 'red',
        title: t.formVersions.notify.draftSaveFailed.title,
        message: err instanceof Error ? err.message : '',
      });
    } finally {
      setSavingDraft(false);
    }
  }, [resolved, drafts, t]);

  const handleSuccess = useCallback(
    (data?: Record<string, unknown>) => {
      const id = draftIdRef.current;
      if (enableDrafts && isCreate && id) {
        draftIdRef.current = undefined;
        // The submission is made; its draft is no longer needed.
        setDraftSavedAt(null);
        drafts.remove(id).catch((err: unknown) => {
          notifications.show({
            color: 'yellow',
            title: t.formVersions.notify.draftRemoveFailed.title,
            message: err instanceof Error ? err.message : '',
          });
        });
      }
      onSuccess?.(data);
    },
    [enableDrafts, isCreate, drafts, onSuccess, t],
  );

  if (loading) {
    return (
      <Paper p="md" mih={200} pos="relative">
        <Center mih={160}>
          <Loader />
        </Center>
      </Paper>
    );
  }

  if (error || !resolved || !renderedDefinition) {
    return (
      <Alert
        icon={<IconAlertCircle size={16} />}
        color="red"
        title={t.dynamicForm.error.title}
      >
        {error ?? t.dynamicForm.error.notFound}
      </Alert>
    );
  }

  if (auto && resolved.rights && !resolved.rights.view) {
    return (
      <Alert
        icon={<IconLock size={16} />}
        color="red"
        title={t.dynamicForm.error.title}
        data-testid="dynamic-form-no-access"
      >
        {t.itemAccess.noAccess}
      </Alert>
    );
  }

  let readOnlyNote: string | null = null;
  if (auto && !viewOnly) {
    if (resolved.version != null)
      readOnlyNote = interpolate(t.itemAccess.editableOnVersion, { version: resolved.version });
  } else if (viewOnly) {
    if (resolved.version == null) readOnlyNote = t.formVersions.readOnly.draftDefinition;
    else if (resolved.current != null && resolved.current !== resolved.version)
      readOnlyNote = interpolate(t.formVersions.readOnly.shownOnOlderVersion, {
        version: resolved.version,
        current: resolved.current,
      });
    else readOnlyNote = interpolate(t.formVersions.readOnly.shownOnVersion, { version: resolved.version });
  }

  return (
    <Stack gap="sm" data-testid="dynamic-form">
      {auto && viewOnly && (
        <Alert
          icon={<IconLock size={16} />}
          color={resolved.rightsFailed ? 'yellow' : 'gray'}
          variant="light"
          data-testid="dynamic-form-access-note"
        >
          {resolved.rightsFailed ? t.itemAccess.rightsFailed : t.itemAccess.viewOnly}
        </Alert>
      )}
      {readOnlyNote && (
        <Alert
          icon={<IconLock size={16} />}
          color="blue"
          variant="light"
          className="bp-form-readonly-note"
          data-testid="dynamic-form-readonly-note"
        >
          {readOnlyNote}
        </Alert>
      )}
      {resolved.draft && !restoredDismissed && !viewOnly && (
        <Alert
          icon={<IconDeviceFloppy size={16} />}
          color="blue"
          variant="light"
          withCloseButton
          onClose={() => setRestoredDismissed(true)}
          data-testid="dynamic-form-draft-restored"
        >
          {interpolate(t.formVersions.draftRestored, {
            time: resolved.draft.date_updated ? new Date(resolved.draft.date_updated).toLocaleString() : '',
          })}
        </Alert>
      )}
      {resolved.draftError && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="yellow"
          variant="light"
          title={t.formVersions.notify.draftLoadFailed.title}
          data-testid="dynamic-form-draft-error"
        >
          {resolved.draftError}
        </Alert>
      )}
      {!viewOnly &&
        apiGroups.map((group) => (
          <ApiIntegrationGroup
            key={group.id}
            group={group}
            collection={renderedDefinition.target_collection}
            itemId={itemId}
            formKey={formKeyOf(renderedDefinition) || undefined}
            onFieldError={showApiFieldError}
            getValues={getValues}
            onApply={applyApiValues}
            translations={translations}
          />
        ))}
      <CollectionForm
        collection={renderedDefinition.target_collection}
        definition={renderedDefinition}
        id={itemId}
        mode={itemId != null ? 'edit' : 'create'}
        defaultValues={defaultValues}
        onSuccess={handleSuccess}
        onCancel={viewOnly ? undefined : onCancel}
        readOnly={viewOnly}
        showDelete={viewOnly || auto ? false : undefined}
        onValuesChange={enableDrafts || apiGroups.length > 0 ? handleValuesChange : undefined}
        valuesPatch={valuesPatch}
        externalFieldErrors={apiFieldErrors}
      />
      {enableDrafts && isCreate && !readOnly && (
        <Group justify="flex-start">
          <Button
            variant="default"
            leftSection={<IconDeviceFloppy size={16} />}
            loading={savingDraft}
            onClick={handleSaveDraft}
            data-testid="dynamic-form-save-draft"
          >
            {t.formVersions.saveDraft}
          </Button>
          {draftSavedAt && (
            <Text size="xs" c="dimmed" data-testid="dynamic-form-draft-saved">
              {interpolate(t.formVersions.draftSavedAt, {
                time: new Date(draftSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              })}
            </Text>
          )}
          {resolved.version != null && (
            <Text size="xs" c="dimmed">
              v{resolved.version}
            </Text>
          )}
        </Group>
      )}
    </Stack>
  );
}

export default DynamicForm;
