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
 * - `enableDrafts` adds a **Save draft** button that stores the partly-filled
 *   answers (no validation) in `fb_submission_drafts` and restores them next
 *   time; the draft is deleted once the submission is made.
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
import { FieldsService, ItemsService, useBuildpadTranslations } from '@buildpad/services';
import {
  buildSubmissionStamp,
  DEFAULT_FORM_STAMP_FIELDS,
  formKeyOf,
  interpolate,
  pickCurrentVersion,
  toReadOnlyDefinition,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type {
  FormDefinition,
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
  /** Offer "Save draft" for a new submission. Default `false`. */
  enableDrafts?: boolean;
  /** Submission-drafts collection (default `fb_submission_drafts`). */
  draftsCollection?: string;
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
  readOnly = false,
  enableDrafts = false,
  draftsCollection,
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
  const valuesRef = useRef<Record<string, unknown>>({});
  const draftIdRef = useRef<string | undefined>(undefined);
  const isCreate = itemId == null;
  const keyCol = stampFields?.key ?? DEFAULT_FORM_STAMP_FIELDS.key;
  const versionCol = stampFields?.version ?? DEFAULT_FORM_STAMP_FIELDS.version;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = async (): Promise<Resolved> => {
      const draftDef = await get(definitionId);
      const formKey = formKeyOf(draftDef);

      // Published versions — optional: a missing versions collection (or no
      // rights on it) means "not versioned" and the draft renders as before.
      let all: FormVersion[] = [];
      try {
        all = await versions.list(draftDef.id ?? definitionId);
      } catch {
        all = [];
      }
      const currentVersion = pickCurrentVersion(all);
      const current = currentVersion?.version ?? null;

      let chosen: FormVersion | null = null;
      if (readOnly && !isCreate) {
        // The version the item was filled on, from its stamp.
        try {
          const item = await new ItemsService(draftDef.target_collection).readOne(
            itemId as string | number,
            [keyCol, versionCol],
          );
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
      } else if (!chosen && version === 'current' && !readOnly) {
        chosen = currentVersion;
      }

      const definition: FormDefinition = chosen
        ? { ...chosen.definition, id: draftDef.id, target_collection: draftDef.target_collection }
        : draftDef;
      const renderedVersion = chosen?.version ?? null;

      let stamp: Record<string, unknown> = {};
      let draft: FormSubmissionDraft | null = null;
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
          draft = await drafts.load(formKey).catch(() => null);
        }
      }
      return { definition, version: renderedVersion, current, stamp, draft };
    };

    load()
      .then((r) => {
        if (cancelled) return;
        draftIdRef.current = r.draft?.id;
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
  }, [definitionId, formsCollection, versionsCollection, itemId, version, readOnly, enableDrafts, keyCol, versionCol]);

  // Create-time defaults: active scope, then the saved draft's answers, then
  // the stamp (a draft must not carry a stale stamp over the current one).
  const defaultValues = useMemo<Record<string, unknown> | undefined>(() => {
    if (!isCreate || readOnly) return undefined;
    const scope = injectActiveScope ? readActiveScopeUri() : null;
    const values: Record<string, unknown> = {
      ...(scope ? { [scopeField]: scope } : {}),
      ...(resolved?.draft?.data ?? {}),
      ...(resolved?.stamp ?? {}),
    };
    return Object.keys(values).length ? values : undefined;
  }, [isCreate, readOnly, injectActiveScope, scopeField, resolved]);

  const renderedDefinition = useMemo(
    () =>
      resolved
        ? readOnly
          ? toReadOnlyDefinition(resolved.definition)
          : resolved.definition
        : null,
    [resolved, readOnly],
  );

  const handleValuesChange = useCallback((values: Record<string, unknown>) => {
    valuesRef.current = values;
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
        drafts.remove(id).catch(() => undefined);
      }
      onSuccess?.(data);
    },
    [enableDrafts, isCreate, drafts, onSuccess],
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

  let readOnlyNote: string | null = null;
  if (readOnly) {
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
      <CollectionForm
        collection={renderedDefinition.target_collection}
        definition={renderedDefinition}
        id={itemId}
        mode={itemId != null ? 'edit' : 'create'}
        defaultValues={defaultValues}
        onSuccess={handleSuccess}
        onCancel={readOnly ? undefined : onCancel}
        readOnly={readOnly}
        showDelete={readOnly ? false : undefined}
        onValuesChange={enableDrafts ? handleValuesChange : undefined}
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
