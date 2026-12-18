/**
 * CollectionForm Component
 *
 * A CRUD wrapper around VForm that handles data fetching and persistence.
 * Uses VForm for the actual form rendering with all @buildpad/ui-interfaces components.
 *
 * Architecture:
 * - CollectionForm = Data layer (fetch fields, load/save items, CRUD operations, permissions)
 * - VForm = Presentation layer (renders fields with proper interfaces from @buildpad/ui-interfaces)
 *
 * Permission enforcement (mirrors DaaS item.vue + get-fields.ts):
 * - Fetches field-level read/write permissions from PermissionsService
 * - Filters fields: only shows fields the user can read
 * - Marks non-writable fields as readonly
 * - Applies permission presets as default values on create
 * - Computes isSavable (hasEdits + saveAllowed)
 * - Surfaces validation errors per-field from the DaaS backend
 *
 * @package @buildpad/ui-collections
 */

"use client";

import {
  Alert,
  Button,
  Group,
  LoadingOverlay,
  Modal,
  Paper,
  Stack,
  Text,
} from "@mantine/core";
import {
  FieldsService,
  ItemsService,
  PermissionsService,
  apiRequest,
  useBuildpadTranslations,
} from "@buildpad/services";
import type { CollectionActionAccess, CollectionAccess } from "@buildpad/services";
import type { Field, FormDefinition } from "@buildpad/types";
import {
  buildFieldsFromDefinition,
  FIELD_VALIDATION_FAILED,
  fieldValidationErrors,
  fieldValidationFailures,
  getDefaultValuesFromFields,
  interpolate,
  isConcealedValue,
  isNonFlatRelationalField,
  isRenderedPresentationInterface,
  isSelfPersistingInterface,
  type CollectionsTranslations,
  type DeepPartial,
} from "@buildpad/utils";
import { VForm, validateItem, type ValidationError } from "@buildpad/ui-form";
import {
  ItemSaveHostProvider,
  RelationalUIProvider,
  type RelationalUIComponents,
} from "@buildpad/services/relational-ui-context";
import { IconAlertCircle, IconCheck, IconTrash, IconX } from "@tabler/icons-react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SaveOptions, type SaveAction } from "./SaveOptions";
import {
  EXTRAS_COLUMN,
  extractExtras,
  flattenExtras,
  mergeExtras,
  missingExtrasColumnMessage,
} from "./extras-storage";

// The item picker the relational interfaces (ListO2M/M2M/M2A) open from inside
// this form. Loaded on demand so a CollectionForm route does not bundle the
// table, filter panel and list toolbar until a picker is opened.
const LazyCollectionList = React.lazy(() =>
  import("./CollectionList").then((m) => ({ default: m.CollectionList })),
);

export interface CollectionFormProps {
  /** Collection name */
  collection: string;
  /** Item ID for edit mode */
  id?: string | number;
  /** Mode: create or edit */
  mode?: "create" | "edit";
  /** Default values for new items */
  defaultValues?: Record<string, unknown>;
  /** Callback on successful save */
  onSuccess?: (data?: Record<string, unknown>) => void;
  /** Callback on cancel */
  onCancel?: () => void;
  /** Callback to navigate to a new create form (for save-and-add-new) */
  onNavigateToCreate?: () => void;
  /** Callback when item is deleted successfully */
  onDelete?: () => void;
  /** Fields to exclude from form */
  excludeFields?: string[];
  /** Fields to show (if set, only these fields are shown) */
  includeFields?: string[];
  /** Whether to show the SaveOptions dropdown alongside the save button */
  showSaveOptions?: boolean;
  /** Whether to show the delete button in edit mode (default: true when id is set) */
  showDelete?: boolean;
  /**
   * Optional form definition (Dynamic Form Builder). When set, the loaded
   * schema fields are overlaid via `buildFieldsFromDefinition` before rendering
   * — applying the definition's order, width, sections, per-field overrides,
   * and conditions. All permission, M2M, save, and validation logic is
   * unchanged. Fields absent from the definition are omitted.
   */
  definition?: FormDefinition;
  /**
   * When `false`, the form renders and evaluates conditions but **never writes**
   * to DaaS on submit — used by the builder's live preview so "Create"/"Save"
   * is a no-op that shows a preview-success message instead of persisting.
   * Default `true`.
   */
  persist?: boolean;
  /**
   * Per-instance overrides of the `collections` dictionary namespace
   * (precedence: this prop > `BuildpadI18nProvider` > English defaults).
   * Forwarded to the SaveOptions menu.
   */
  translations?: DeepPartial<CollectionsTranslations>;
  /**
   * Locale of the field labels (e.g. `'id'` or `'en-US'`), matched against
   * each field's `meta.translations`: exactly, then by language
   * (`'id'` ↔ `'id-ID'`). Forwarded to VForm. Without it a field is labelled
   * with its first translation.
   */
  locale?: string;
  /**
   * Shapes the fields a save writes: an edit's changed fields, a create's
   * fields. Used, for example, to add a write-only `token_kind` beside a new
   * token (components/ui/system-token-kind). Without it nothing changes.
   */
  transformChanges?: (changes: Record<string, unknown>) => Record<string, unknown>;
  /**
   * Access granted to this form only, applied over the user's
   * `/api/permissions/me` answer for the collection: each action given here
   * replaces that action's entry, and its `fields` limit which fields are
   * editable, as a grant's do. For a host that knows the backend allows more
   * on this one item than the collection grants, e.g. a user editing their
   * own profile without an update grant. Applied only after a permissions
   * load succeeds; an administrator has full access anyway.
   */
  accessOverride?: Partial<Record<"create" | "update" | "delete", CollectionActionAccess>>;
  /**
   * Render the item read-only: every field disabled and no save / delete /
   * cancel actions. Read permissions still apply (fields the user may not
   * read stay hidden). Use with `mode="edit"` and an `id`. Default `false`.
   */
  readOnly?: boolean;
  /**
   * Called with the complete form values whenever the user changes a field
   * (e.g. to save a draft of a partly-filled submission).
   */
  onValuesChange?: (values: Record<string, unknown>) => void;
  /**
   * Values to write into the form from outside (e.g. returned by a form
   * action). Applied over the current values each time `seq` changes; the
   * user still saves them as usual.
   */
  valuesPatch?: { seq: number; values: Record<string, unknown> } | null;
  /**
   * Messages to show under fields, set from outside the form (e.g. a form
   * action's `$error.field`). Keyed by field name; shown with the form's own
   * validation errors.
   */
  externalFieldErrors?: Record<string, string>;
  /**
   * Optimistic locking, live: in edit mode the form reads the record's ETag
   * again when the window regains focus and every this many milliseconds
   * while the tab is visible, and says so when someone else changed it
   * (before a save fails with 409). Default 60000; 0 checks on focus only;
   * a negative value turns the live check off. Only for a backend that sends
   * ETags.
   */
  staleCheckIntervalMs?: number;
}

/** Permission state exposed to parent components */
export interface FormPermissionState {
  createAllowed: boolean;
  updateAllowed: boolean;
  deleteAllowed: boolean;
  saveAllowed: boolean;
  hasEdits: boolean;
  isSavable: boolean;
}

// System fields that should be auto-generated.
// Not "sort": a field of that name is as often the user's own column, and
// matching the name hid it from every form. The sort field DaaS manages for
// manual ordering is hidden by its own meta.hidden, which VForm honours.
const SYSTEM_FIELDS = new Set([
  "id",
  "user_created",
  "user_updated",
  "date_created",
  "date_updated",
]);

// Fields that are read-only by nature
const READ_ONLY_FIELDS = new Set([
  "id",
  "user_created",
  "user_updated",
  "date_created",
  "date_updated",
]);

// Stable empty references to prevent re-renders
const EMPTY_OBJECT: Record<string, unknown> = {};
const EMPTY_ARRAY: string[] = [];

/** Junction metadata resolved from /api/relations for a single M2M alias field */
interface M2MJunctionInfo {
  /** The junction/through collection (e.g. "tasks_tags") */
  junctionCollection: string;
  /** FK in junction pointing back to the parent (e.g. "tasks_id") */
  reverseJunctionField: string;
  /** FK in junction pointing to the related collection (e.g. "tags_id") */
  junctionField: string;
  /**
   * The junction table's own primary key column. NOT always "id" — the M2M
   * hook resolves it from the schema and keys its staged update entries by
   * it, so reading a hardcoded `.id` here silently skipped every update.
   */
  junctionPrimaryKeyField: string;
}

/** Narrow-check: is value a staged M2M changes object? */
function isM2MChangesItem(value: unknown): value is {
  create: Record<string, unknown>[];
  update: Record<string, unknown>[];
  delete: (string | number)[];
} {
  return !!(
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "create" in (value as object) &&
    "update" in (value as object) &&
    "delete" in (value as object)
  );
}

/** Junction of a `files` field (from DaaS's files interface options). */
interface FilesJunctionInfo {
  junctionCollection: string;
  /** FK in the junction pointing back to this item */
  junctionFieldCurrent: string;
  /** FK in the junction pointing to daas_files */
  junctionFieldRelated: string;
}

/**
 * The junction a `files` field links through: its options' junction_* keys
 * when it has them, else `<collection>_daas_files` — the same resolution the
 * files interface uses to load the field (its `junctionConfig` prop, or its
 * convention).
 */
function filesJunctionOf(collection: string, field: Field): FilesJunctionInfo {
  const options = (field.meta?.options ?? {}) as Record<string, unknown>;
  const junctionCollection = options.junction_collection as string | undefined;
  const junctionFieldCurrent = options.junction_field_current as string | undefined;
  if (junctionCollection && junctionFieldCurrent) {
    return {
      junctionCollection,
      junctionFieldCurrent,
      junctionFieldRelated: (options.junction_field_related as string | undefined) ?? "daas_files_id",
    };
  }
  return {
    junctionCollection: `${collection}_daas_files`,
    junctionFieldCurrent: `${collection}_id`,
    junctionFieldRelated: "daas_files_id",
  };
}

/** A relation row of `/api/relations`, as far as the junction lookup reads it. */
interface RelationRow {
  collection: string;
  field: string;
  related_collection: string | null;
  meta: { one_field?: string | null; one_collection?: string | null; junction_field?: string | null } | null;
}

/**
 * The junction of a `files` field from the relation metadata: the relation
 * whose `one_collection.one_field` is this field. Null when there is none
 * (then the options or the `<collection>_daas_files` convention apply).
 * Exported for tests.
 */
export function filesJunctionFromRelations(
  relations: RelationRow[],
  collection: string,
  field: string,
): FilesJunctionInfo | null {
  const rel = relations.find(
    (r) =>
      r.meta?.junction_field &&
      r.meta.one_field === field &&
      (r.meta.one_collection === collection || r.related_collection === collection),
  );
  if (!rel?.meta?.junction_field) return null;
  return {
    junctionCollection: rel.collection,
    junctionFieldCurrent: rel.field,
    junctionFieldRelated: rel.meta.junction_field,
  };
}

function isFilesField(f: Field): boolean {
  const special = f.meta?.special;
  return isSelfPersistingInterface(f.meta?.interface) || (Array.isArray(special) && special.includes("files"));
}

/** A file's id from a files value entry or a junction FK (an id, or an object with one). */
function fileIdOf(value: unknown): string | null {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id: unknown }).id;
    if (typeof id === "string" || typeof id === "number") return String(id);
  }
  return null;
}

/** Past this depth two values are called different, which is the safe answer. */
const SAME_CONTENT_MAX_DEPTH = 20;

/**
 * Whether two prop values hold the same content. Arrays and plain objects are
 * compared member by member and dates by their time; anything else must be
 * the same value (`Object.is`).
 */
function sameContent(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return false;
  }
  if (depth >= SAME_CONTENT_MAX_DEPTH) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => sameContent(item, b[index], depth + 1))
    );
  }
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  const prototype = Object.getPrototypeOf(a);
  if (
    prototype !== Object.getPrototypeOf(b) ||
    (prototype !== Object.prototype && prototype !== null)
  ) {
    return false;
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(right, key) &&
        sameContent(left[key], right[key], depth + 1),
    )
  );
}

/**
 * The previous reference for as long as the value's content is unchanged.
 *
 * Hosts pass `defaultValues`, `excludeFields`, `includeFields` and
 * `definition` as inline literals, a new identity on every render, and the
 * load effect depends on all four. Keyed on identity, every render of the
 * host while the form was loading ran the load again.
 */
function useContentStable<T>(value: T): T {
  const ref = useRef(value);
  if (!sameContent(ref.current, value)) {
    ref.current = value;
  }
  return ref.current;
}

/**
 * CollectionForm - Dynamic form for creating/editing collection items
 */
export const CollectionForm: React.FC<CollectionFormProps> = ({
  collection,
  id,
  mode = "create",
  defaultValues,
  onSuccess,
  onCancel,
  onNavigateToCreate,
  onDelete,
  excludeFields,
  includeFields,
  showSaveOptions = false,
  showDelete,
  definition,
  persist = true,
  translations,
  locale,
  transformChanges,
  accessOverride,
  readOnly = false,
  onValuesChange,
  valuesPatch,
  externalFieldErrors,
  staleCheckIntervalMs = 60_000,
}) => {
  // Strings: component prop > provider dictionary > English defaults.
  const t = useBuildpadTranslations((d) => d.collections, translations);
  const common = useBuildpadTranslations((d) => d.common);

  // Stable references for the optional props the load depends on: each keeps
  // its identity until its content changes (see useContentStable).
  const stableDefinition = useContentStable(definition);
  const stableDefaultValues = useContentStable(defaultValues || EMPTY_OBJECT);
  const stableExcludeFields = useContentStable(excludeFields || EMPTY_ARRAY);
  const stableIncludeFields = useContentStable(includeFields);
  const stableAccessOverride = useContentStable(accessOverride);

  // Stable signature so the load effect re-runs when the definition changes
  // (e.g. live preview in the builder) without depending on object identity.
  const definitionSignature = useMemo(
    () => (stableDefinition ? JSON.stringify(stableDefinition) : ""),
    [stableDefinition],
  );

  const [fields, setFields] = useState<Field[]>([]);
  // PK column resolved from field metadata (schema.is_primary_key); collections
  // may use a primary key not named "id"
  const [resolvedPk, setResolvedPk] = useState<string>("id");
  // Set only when the resolved PK is NOT auto-generated (no auto-increment,
  // no uuid special) — e.g. a "manually entered string" PK. SYSTEM_FIELDS /
  // READ_ONLY_FIELDS name-match "id" unconditionally, which wrongly hid and
  // stripped a manually-entered PK just because it happened to be named
  // "id". This carve-out lets that field render and submit like any other
  // required column while leaving genuinely auto-generated PKs (and the
  // other system fields) untouched.
  const [manualPrimaryKeyField, setManualPrimaryKeyField] = useState<string | null>(null);
  const [formData, setFormData] =
    useState<Record<string, unknown>>(stableDefaultValues);
  const [initialFormData, setInitialFormData] =
    useState<Record<string, unknown>>(stableDefaultValues);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  // Optimistic locking: the item's ETag from the last read/save (null when
  // the backend sends none: then no If-Match is sent, as before), and whether
  // the last save got a 409 because the row changed since.
  const etagRef = useRef<string | null>(null);
  const fetchedFieldsRef = useRef<string[] | undefined>(undefined);
  const [stale, setStale] = useState(false);
  // Changed elsewhere, seen by the live check (no save has failed yet).
  const [staleLive, setStaleLive] = useState(false);
  const [reloadingStale, setReloadingStale] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // The fields' own rules (meta.required, meta.validation) the item failed
  // when a save was asked for; shown per field by VForm. Nothing is sent
  // while any is listed.
  const [ruleErrors, setRuleErrors] = useState<ValidationError[]>([]);

  // ----- Permission state -----
  const [createAllowed, setCreateAllowed] = useState(true);
  const [updateAllowed, setUpdateAllowed] = useState(true);
  const [deleteAllowed, setDeleteAllowed] = useState(false);
  // The last /permissions/me load failed: the form is read-only and shows a
  // load error with a Retry until a load succeeds.
  const [permissionsFailed, setPermissionsFailed] = useState(false);
  // Bumped by Retry: reruns the load, asking /permissions/me again.
  const [permissionsAttempt, setPermissionsAttempt] = useState(0);
  // Whether the target collection actually has the `extras` jsonb column that
  // `store: 'extras'` fields write into (guards a cryptic DaaS 500 when absent).
  const [hasExtrasColumn, setHasExtrasColumn] = useState(true);

  // ----- M2M junction map (fieldName → junction metadata) -----
  const [m2mJunctionMap, setM2mJunctionMap] = useState<Record<string, M2MJunctionInfo>>({});

  // ----- Delete state -----
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // A save is several requests (the item, then its junction rows) and not
  // atomic. When a later request fails, these remember what the failed
  // attempt already wrote, so the retry does not write it again: the item a
  // create made (it was created a second time, with its links), and the
  // junction rows created or deleted. Cleared by a load and by a save that
  // completes.
  const createdItemRef = useRef<{ id: string | number; sent: Record<string, unknown> } | null>(null);
  const writtenLinksRef = useRef(new WeakSet<object>());
  const deletedLinksRef = useRef(new Set<string>());
  const forgetPartialSave = () => {
    createdItemRef.current = null;
    writtenLinksRef.current = new WeakSet<object>();
    deletedLinksRef.current = new Set<string>();
  };

  // Track if data has been loaded to prevent re-fetching. It is false from the
  // moment a load starts until that load has applied its result.
  const dataLoadedRef = useRef(false);
  const lastLoadKey = useRef<string>("");

  // =========================================================================
  // Permission-aware field + item loading
  // =========================================================================
  useEffect(() => {
    const loadKey = `${collection}-${id}-${mode}-${definitionSignature}-${permissionsAttempt}-${JSON.stringify(stableAccessOverride ?? null)}`;
    if (dataLoadedRef.current && lastLoadKey.current === loadKey) {
      return;
    }

    // A load that is superseded must not apply its result. The effect runs
    // again when the inputs change in content, and twice on mount under React
    // strict mode; without this each run's load finished on its own, and the
    // one that answered last reset the form — over what the user had typed
    // since the first one drew it, or with the item of an `id` no longer shown.
    let cancelled = false;
    // What is drawn stops being "the loaded state of `lastLoadKey`" here, so a
    // load cancelled halfway is never mistaken for a finished one when the
    // inputs return to the key loaded before it.
    dataLoadedRef.current = false;
    // A new item (or another one) is loaded: nothing of an earlier failed
    // save is reused for it.
    createdItemRef.current = null;
    writtenLinksRef.current = new WeakSet<object>();
    deletedLinksRef.current = new Set<string>();

    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);
        setFieldErrors({});
        setRuleErrors([]);

        // Fetch fields + permissions in parallel. A failed permissions load
        // still draws the item, read-only, with the load error and a Retry.
        const fieldsService = new FieldsService();
        let permissionsLoaded = true;
        const [allFields, collectionAccess] = await Promise.all([
          fieldsService.readAll(collection),
          PermissionsService.loadMyCollectionAccess(permissionsAttempt > 0).catch(() => {
            permissionsLoaded = false;
            return {} as CollectionAccess;
          }),
        ]);
        if (cancelled) return;
        setPermissionsFailed(!permissionsLoaded);

        // Does the target collection expose the `extras` jsonb tail column?
        setHasExtrasColumn(allFields.some((f) => f.field === EXTRAS_COLUMN));

        // Resolve the collection's real PK column (may not be named "id")
        const pkField = allFields.find((f) => f.schema?.is_primary_key);
        const schemaPk = pkField?.field;
        setResolvedPk(schemaPk ?? "id");

        // A PK is only "manually entered" when the user genuinely has to type
        // its value; everything else is generated somewhere and must stay
        // hidden and stripped from the payload as before.
        //
        // Default to "generated" and require positive evidence of a manual
        // PK, not the reverse. Getting this backwards misclassifies every
        // shape we fail to enumerate, and that surfaces a stray `id` control
        // on every create form in the app — the field filter below has no
        // `meta.hidden` check, so SYSTEM_FIELDS is the only thing hiding it.
        // In particular `createCollection`'s baseline `id` (services/
        // collections.ts) is a uuid with has_auto_increment:false and NO
        // meta.special, so a has_auto_increment/special-only test reads it
        // as manual.
        const isPkAutoGenerated =
          !!pkField &&
          // integer/bigint identity or serial column
          (pkField.schema?.has_auto_increment === true ||
            // uuid PK — DaaS marks generated ones special:["uuid"], but the
            // baseline collection template sets only type:"uuid"
            pkField.type === "uuid" ||
            pkField.meta?.special?.includes("uuid") === true ||
            // DB-side default (gen_random_uuid(), nextval(...)): the column
            // fills itself, and these report has_auto_increment:false
            pkField.schema?.default_value != null ||
            // explicitly not user-writable, so it cannot be user-supplied
            pkField.meta?.readonly === true);
        setManualPrimaryKeyField(
          schemaPk && !isPkAutoGenerated ? schemaPk : null,
        );

        // The host's override replaces the actions it names, for this form.
        const access: Record<string, CollectionActionAccess> = {
          ...(collectionAccess?.[collection] || {}),
          ...(permissionsLoaded ? stableAccessOverride : undefined),
        };
        const readAccess: CollectionActionAccess | undefined = access.read;
        const createAccess: CollectionActionAccess | undefined = access.create;
        const updateAccess: CollectionActionAccess | undefined = access.update;
        const deleteAccess: CollectionActionAccess | undefined = access.delete;

        // Determine create/update/delete allowed. An administrator has full
        // access; anyone else has exactly what the map grants. An empty map
        // (no grants, or a failed /permissions/me) grants nothing: treating it
        // as full access gave a user with no permissions an editable form.
        // Who is an administrator is only known from a load that succeeded:
        // after a failure the cached flag may be an old answer.
        const isAdmin = permissionsLoaded && PermissionsService.isAdmin;
        setCreateAllowed(isAdmin || !!createAccess);
        setUpdateAllowed(isAdmin || !!updateAccess);
        setDeleteAllowed(isAdmin || !!deleteAccess);

        // Compute readable field names
        let readFields: string[] | null = null;
        if (!isAdmin && readAccess) {
          readFields = readAccess.fields || null; // null = wildcard
          if (readFields && readFields.includes("*")) readFields = null;
        }

        // Compute writable field names for the current action
        const actionAccess = mode === "create" ? createAccess : updateAccess;
        let writeFields: string[] | null = null;
        if (!isAdmin && actionAccess) {
          writeFields = actionAccess.fields || null;
          if (writeFields && writeFields.includes("*")) writeFields = null;
        }

        // Filter fields based on read permissions, system fields, etc.
        let editableFields = allFields.filter((f) => {
          // Exclude system fields unless they're in defaultValues.
          // Exception: the resolved PK only counts as "system" here when it
          // is actually auto-generated — a manually-entered PK (e.g. a
          // "manually entered string" id) must stay in the form.
          if (
            SYSTEM_FIELDS.has(f.field) &&
            (f.field !== schemaPk || isPkAutoGenerated) &&
            !stableDefaultValues[f.field]
          ) {
            return false;
          }
          // Exclude alias fields UNLESS they are group, presentation, or system interfaces
          if (f.type === "alias") {
            const isGroup = f.meta?.special?.includes?.("group");
            const isPresentation = isRenderedPresentationInterface(f.meta?.interface);
            const isRelationalAlias =
              f.meta?.special?.includes?.("o2m") ||
              f.meta?.special?.includes?.("m2m") ||
              f.meta?.special?.includes?.("m2a") ||
              f.meta?.special?.includes?.("files");
            if (!isGroup && !isPresentation && !isRelationalAlias) {
              return false;
            }
          }
          // Apply exclude list
          if (stableExcludeFields.includes(f.field)) {
            return false;
          }
          // Apply include list if provided
          if (stableIncludeFields && !stableIncludeFields.includes(f.field)) {
            return false;
          }
          return true;
        });

        // Apply read permission filter — only show fields the user can read
        if (readFields) {
          const readSet = new Set(readFields);
          editableFields = editableFields.filter(
            (f) => readSet.has(f.field) || f.type === "alias",
          );
        }

        // Mark non-writable fields as readonly
        if (writeFields) {
          const writeSet = new Set(writeFields);
          editableFields = editableFields.map((f) => {
            if (f.type === "alias") return f; // groups aren't data fields
            if (!writeSet.has(f.field)) {
              return {
                ...f,
                meta: { ...f.meta!, readonly: true },
              };
            }
            return f;
          });
        }

        // Overlay the form definition (order, width, sections, per-field
        // overrides, conditions) onto the permission-filtered schema fields.
        // Applied last so it cannot bypass read/write permission filtering.
        if (stableDefinition) {
          editableFields = buildFieldsFromDefinition(editableFields, stableDefinition);
        }

        // A files field whose options do not name its junction: read it from
        // the relation metadata, so a junction not called
        // `<collection>_daas_files` still loads and saves its attachments
        // (the form's save and the files interface both read these options).
        const unresolvedFiles = editableFields.filter(
          (f) => isFilesField(f) && !(f.meta?.options as Record<string, unknown> | null | undefined)?.junction_collection,
        );
        if (unresolvedFiles.length > 0) {
          try {
            const relResp = await apiRequest<{ data?: RelationRow[] }>("/api/relations");
            if (cancelled) return;
            const relations = relResp?.data ?? [];
            editableFields = editableFields.map((f) => {
              if (!unresolvedFiles.includes(f)) return f;
              const j = filesJunctionFromRelations(relations, collection, f.field);
              if (!j) return f;
              return {
                ...f,
                meta: {
                  ...f.meta!,
                  options: {
                    ...((f.meta?.options as Record<string, unknown> | null) ?? {}),
                    junction_collection: j.junctionCollection,
                    junction_field_current: j.junctionFieldCurrent,
                    junction_field_related: j.junctionFieldRelated,
                  },
                },
              };
            });
          } catch {
            // Non-fatal: the naming convention applies.
          }
        }

        setFields(editableFields);

        // Resolve junction metadata for M2M alias fields so handleSave can
        // flush creates/updates/deletes via the junction collection directly.
        const m2mAliasFields = editableFields.filter(
          (f) => f.type === "alias" && f.meta?.special?.includes?.("m2m"),
        );
        if (m2mAliasFields.length > 0) {
          try {
            const relationsResp = await apiRequest<{
              data: Array<{
                collection: string;
                field: string;
                related_collection: string | null;
                meta: {
                  one_field?: string | null;
                  one_collection?: string | null;
                  junction_field?: string | null;
                } | null;
              }>;
            }>("/api/relations");
            if (cancelled) return;
            const relations = relationsResp.data ?? [];
            const junctionMap: Record<string, M2MJunctionInfo> = {};
            for (const m2mField of m2mAliasFields) {
              const rel = relations.find(
                (r) =>
                  r.meta?.junction_field &&
                  ((r.related_collection === collection &&
                    r.meta.one_field === m2mField.field) ||
                    (r.meta.one_collection === collection &&
                      r.meta.one_field === m2mField.field)),
              );
              if (rel?.meta?.junction_field) {
                junctionMap[m2mField.field] = {
                  junctionCollection: rel.collection,
                  reverseJunctionField: rel.field,
                  junctionField: rel.meta.junction_field,
                  // Resolved below from the junction collection's own fields.
                  junctionPrimaryKeyField: "id",
                };
              }
            }
            // Resolve each junction's real PK column. The M2M hook keys its
            // staged update entries by this field, so a hardcoded "id" here
            // silently dropped every update on junctions keyed otherwise.
            await Promise.all(
              Object.values(junctionMap).map(async (info) => {
                try {
                  const fieldsResp = await apiRequest<{
                    data?: Array<{ field: string; schema?: { is_primary_key?: boolean } | null }>;
                  }>(`/api/fields/${info.junctionCollection}`);
                  const pk = (fieldsResp.data ?? []).find((f) => f.schema?.is_primary_key);
                  if (pk?.field) info.junctionPrimaryKeyField = pk.field;
                } catch {
                  // Keep the "id" default; the update path throws on mismatch.
                }
              }),
            );
            if (cancelled) return;
            setM2mJunctionMap(junctionMap);
          } catch {
            // Non-fatal: M2M save falls back to including in PATCH body
          }
          if (cancelled) return;
        }

        // Build initial form data
        let initialData: Record<string, unknown> = { ...stableDefaultValues };

        // Apply permission presets as defaults on create
        if (mode === "create") {
          // Seed each field's own schema-level default (e.g. a column's
          // `DEFAULT 'active'`).
          //
          // Only fields the user can actually WRITE and actually SEE are
          // seeded. Everything in formData is sent on create, so seeding a
          // field outside the role's write permission puts it in the payload
          // for the role to be rejected on, and seeding a condition-hidden
          // field writes a value the user was never shown.
          const seedableFields = editableFields.filter(
            (f) =>
              f.meta?.readonly !== true &&
              f.meta?.hidden !== true &&
              (!writeFields || writeFields.includes(f.field)),
          );
          const schemaDefaults = getDefaultValuesFromFields(seedableFields);

          const presets = actionAccess?.presets;
          if (presets && typeof presets === "object") {
            initialData = { ...presets, ...initialData };
          }

          // Applied LAST so it sits at the BOTTOM of the precedence chain:
          // a column default is the weakest signal, and both a permission
          // preset (which is how a role forces status/owner/tenant on create)
          // and an explicit `defaultValues` prop must win over it. Merging it
          // before the presets folded it into `initialData`, which then beat
          // the preset it was supposed to lose to.
          initialData = { ...schemaDefaults, ...initialData };
        }

        // If editing, load the existing item
        if (mode === "edit" && id) {
          const itemsService = new ItemsService(collection);
          // Fetch only flat fields — omitting `fields` entirely falls back to
          // the backend's "select everything" default, which 500s on any
          // O2M/M2M/M2A field requested bare (no single column to select;
          // same failure CollectionList hits without its own exclusion).
          // Safe to drop: ListO2M/ListM2M/ListM2A each load their own linked
          // items independently via their relation hooks once mounted with
          // the real primaryKey — they don't depend on this initial value.
          const fetchableFields = editableFields
            // Same check as CollectionList: an m2a/m2m/o2m special or a
            // list-o2m/m2m/m2a interface (select-dropdown-m2o fetches fine).
            .filter((f) => !isNonFlatRelationalField(f))
            .map((f) => f.field);
          const resolvedPkField = schemaPk ?? "id";
          if (!fetchableFields.includes(resolvedPkField)) {
            fetchableFields.unshift(resolvedPkField);
          }
          fetchedFieldsRef.current = fetchableFields;
          let etag: string | null = null;
          const item = await itemsService.readOne(id, fetchableFields, {
            onEtag: (e) => {
              etag = e;
            },
          });
          if (cancelled) return;
          etagRef.current = etag;
          initialData = { ...initialData, ...item };
        }

        // Flatten the `extras` jsonb tail back into flat form values so extra
        // fields hydrate. The raw `extras` object is retained in state to serve
        // as the merge base on save (see splitData/handleSave below).
        initialData = flattenExtras(initialData, EXTRAS_COLUMN);

        setFormData(initialData);
        setInitialFormData(initialData);

        // Mark as loaded
        dataLoadedRef.current = true;
        lastLoadKey.current = loadKey;
      } catch (err) {
        if (cancelled) return;
        console.error("Error loading form data:", err);
        setError(err instanceof Error ? err.message : t.form.errors.loadFailed);
      } finally {
        // The load that superseded this one owns the loading state now.
        if (!cancelled) setLoading(false);
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [
    collection,
    id,
    mode,
    stableDefaultValues,
    stableExcludeFields,
    stableIncludeFields,
    stableDefinition,
    definitionSignature,
    t,
    permissionsAttempt,
    stableAccessOverride,
  ]);

  // =========================================================================
  // Derived state: hasEdits, saveAllowed, isSavable
  // =========================================================================
  const hasEdits = useMemo(() => {
    // Compare current formData to initialFormData
    const keys = new Set([
      ...Object.keys(formData),
      ...Object.keys(initialFormData),
    ]);
    for (const key of keys) {
      if (READ_ONLY_FIELDS.has(key) && key !== manualPrimaryKeyField) continue;
      // VForm drops a key from the model when its value returns to the
      // loaded one (see handleFormUpdate), so a missing key is "as loaded",
      // not "emptied". Comparing it as undefined kept Save and Discard
      // enabled after the user typed the original value back.
      const current = key in formData ? formData[key] : initialFormData[key];
      if (current !== initialFormData[key]) return true;
    }
    return false;
  }, [formData, initialFormData, manualPrimaryKeyField]);

  const saveAllowed = useMemo(() => {
    if (mode === "create") return createAllowed;
    return updateAllowed;
  }, [mode, createAllowed, updateAllowed]);

  const isSavable = useMemo(() => {
    return saveAllowed && (mode === "create" || hasEdits);
  }, [saveAllowed, mode, hasEdits]);

  // Field names whose values are stored in the `extras` jsonb tail rather than a
  // real column (set by `buildFieldsFromDefinition` via `meta.store`).
  const extrasFieldNames = useMemo(
    () =>
      new Set(
        fields.filter((f) => f.meta?.store === "extras").map((f) => f.field),
      ),
    [fields],
  );

  // =========================================================================
  // Compute disabledOptions for SaveOptions
  // =========================================================================
  const disabledSaveOptions = useMemo<SaveAction[]>(() => {
    const disabled: SaveAction[] = [];
    if (!isSavable) {
      disabled.push("save-and-stay", "save-and-add-new", "save-as-copy");
    }
    if (mode === "create") {
      disabled.push("save-as-copy"); // Can't copy an item that doesn't exist yet
    }
    if (!hasEdits) {
      disabled.push("discard-and-stay");
    }
    return disabled;
  }, [isSavable, mode, hasEdits]);

  // Update form field - used by VForm's onUpdate callback
  const onValuesChangeRef = useRef(onValuesChange);
  onValuesChangeRef.current = onValuesChange;
  const handleFormUpdate = useCallback((values: Record<string, unknown>) => {
    // Replace, don't merge. VForm always emits the COMPLETE model — including
    // when it drops a key because the value returned to its initial/default
    // (handleFieldChange) or was unset (handleFieldUnset). Merging kept the
    // dropped key at its stale value, so re-selecting a field's default
    // visibly snapped the control back to the previous choice and submitted
    // that instead.
    setFormData(values);
    onValuesChangeRef.current?.(values);
    setSuccess(false);
    setFieldErrors({}); // Clear field errors when user edits
    setRuleErrors([]);
  }, []);

  // Values written from outside (`valuesPatch`), once per `seq`.
  const appliedPatchSeq = useRef<number | null>(null);
  useEffect(() => {
    if (!valuesPatch || appliedPatchSeq.current === valuesPatch.seq) return;
    appliedPatchSeq.current = valuesPatch.seq;
    setFormData((prev) => {
      const next = { ...prev, ...valuesPatch.values };
      onValuesChangeRef.current?.(next);
      return next;
    });
    setSuccess(false);
  }, [valuesPatch]);

  // Compute primary key for VForm context
  const primaryKey = mode === "create" ? "+" : id;

  // =========================================================================
  // Parse DaaS validation errors into per-field errors
  // =========================================================================
  const parseValidationErrors = (err: unknown): Record<string, string> => {
    if (!err || typeof err !== "object") return {};
    const errObj = err as Record<string, unknown>;

    // DaaS returns: { errors: [{ message, extensions: { code, field } }] }
    // The Engine's server-side field validation (FIELD_VALIDATION_FAILED)
    // names every failing field in `extensions.fields`.
    if (Array.isArray(errObj.errors)) {
      const fieldErrs: Record<string, string> = fieldValidationErrors(
        err,
        t.form.errors.fieldValidationFallback,
      );
      for (const e of errObj.errors) {
        if (e?.extensions?.code === FIELD_VALIDATION_FAILED) continue;
        const field = e?.extensions?.field || e?.field;
        const message = e?.message || t.form.errors.fieldValidationFallback;
        if (field) {
          fieldErrs[String(field)] = String(message);
        }
      }
      return fieldErrs;
    }
    return {};
  };

  // =========================================================================
  // M2M flush helper — creates/updates/deletes junction records directly
  // instead of relying on DaaS to process nested M2M payloads in the parent
  // PATCH, which is not reliably supported.
  // =========================================================================
  const flushM2MChanges = async (
    parentId: string | number,
    m2mEntries: Array<{
      junctionInfo: M2MJunctionInfo;
      changes: {
        create: Record<string, unknown>[];
        update: Record<string, unknown>[];
        delete: (string | number)[];
      };
    }>,
  ) => {
    for (const { junctionInfo, changes } of m2mEntries) {
      const { junctionCollection, reverseJunctionField, junctionField, junctionPrimaryKeyField } = junctionInfo;
      const junctionService = new ItemsService(junctionCollection);

      for (const entry of changes.create) {
        // Written by an earlier attempt of this save that failed later on.
        if (writtenLinksRef.current.has(entry)) continue;
        // selectItems stages entries as {[junctionField]: {id: "uuid"}} — a
        // nested object wrapping the related PK. Flatten it to the bare PK
        // before sending to the junction API; PostgreSQL can't parse the JSON
        // object as a uuid column value.
        // createItem entries have richer related data (e.g., {name: "..."}) and
        // are intentionally left as-is so DaaS deep-creates the related record.
        const relatedValue = entry[junctionField];
        const isSelectEntry =
          relatedValue &&
          typeof relatedValue === "object" &&
          !Array.isArray(relatedValue) &&
          Object.keys(relatedValue as object).length === 1 &&
          "id" in (relatedValue as object);

        const flatEntry = isSelectEntry
          ? { ...entry, [junctionField]: (relatedValue as Record<string, unknown>).id }
          : entry;

        await junctionService.createOne({
          [reverseJunctionField]: parentId,
          ...flatEntry,
        });
        writtenLinksRef.current.add(entry);
      }

      for (const entry of changes.update) {
        // The hook keys update entries by the junction's real PK column, which
        // is not always "id". Reading a hardcoded `.id` here meant every
        // staged update was skipped for such junctions while the save still
        // reported success — a silent data loss (a reorder would visibly
        // apply, then snap back on the next reload). Throw rather than skip so
        // a future key mismatch surfaces instead of vanishing.
        const junctionId = entry[junctionPrimaryKeyField] as string | number | undefined;
        if (junctionId == null) {
          throw new Error(
            interpolate(t.form.errors.junctionUpdateMissingKey, {
              junctionCollection,
              junctionPrimaryKeyField,
            }),
          );
        }
        await junctionService.updateOne(junctionId, entry);
      }

      for (const junctionId of changes.delete) {
        const deleteKey = `${junctionCollection}:${String(junctionId)}`;
        if (deletedLinksRef.current.has(deleteKey)) continue;
        await junctionService.deleteOne(junctionId);
        deletedLinksRef.current.add(deleteKey);
      }
    }
  };

  // =========================================================================
  // Files flush — the files interface stages its picks and removals while
  // this form saves its item (see ItemSaveHostProvider below); they are
  // written here, after the item. The junction is read first and only the
  // difference is written, so a retry after a failure writes nothing twice.
  // =========================================================================
  const flushFilesChanges = async (
    parentId: string | number,
    filesEntries: Array<{ field: Field; value: unknown }>,
  ) => {
    for (const { field, value } of filesEntries) {
      const { junctionCollection, junctionFieldCurrent, junctionFieldRelated } =
        filesJunctionOf(collection, field);
      const junctionService = new ItemsService(junctionCollection);
      const wanted = new Set(
        (Array.isArray(value) ? value : [])
          .map(fileIdOf)
          .filter((fileId): fileId is string => fileId !== null),
      );
      const { data: rows = [] } = await junctionService.readByQuery({
        filter: { [junctionFieldCurrent]: { _eq: parentId } },
        limit: -1,
      });
      const linked = new Set<string>();
      for (const row of rows) {
        const fileId = fileIdOf(row[junctionFieldRelated]);
        if (fileId !== null && wanted.has(fileId)) {
          linked.add(fileId);
          continue;
        }
        const rowId = row.id as string | number | undefined;
        if (rowId !== undefined && rowId !== null) await junctionService.deleteOne(rowId);
      }
      for (const fileId of wanted) {
        if (linked.has(fileId)) continue;
        await junctionService.createOne({
          [junctionFieldCurrent]: parentId,
          [junctionFieldRelated]: fileId,
        });
      }
    }
  };

  // =========================================================================
  // Save handler
  // =========================================================================
  const handleSave = async (afterSave?: "stay" | "add-new" | "copy") => {
    setSaving(true);
    setStale(false);
    setStaleLive(false);
    setError(null);
    setSuccess(false);
    setFieldErrors({});

    // Preview mode: never write to DaaS — just acknowledge the submit.
    if (!persist) {
      setSuccess(true);
      setSaving(false);
      return;
    }

    try {
      // Remove read-only fields from data — except a manually-entered PK,
      // which must reach the backend or the insert fails a NOT NULL
      // constraint on the PK column.
      const dataToSave = { ...formData };
      READ_ONLY_FIELDS.forEach((f) => {
        if (f === manualPrimaryKeyField) return;
        if (!stableDefaultValues[f]) {
          delete dataToSave[f];
        }
      });

      const itemsService = new ItemsService(collection);

      // Helper: split dataToSave into scalar fields, M2M changes, and `extras`.
      // M2M changes ({create, update, delete}) are flushed via the junction
      // collection API rather than embedded in the parent PATCH body, because
      // DaaS does not reliably process nested M2M payloads. `extras` values
      // (store==='extras') are peeled off here and merged into the item's single
      // `extras` jsonb column by the caller.
      const splitData = (source: Record<string, unknown>) => {
        const { rest, extras } = extractExtras(
          source,
          extrasFieldNames,
          EXTRAS_COLUMN,
        );
        const scalar: Record<string, unknown> = {};
        const m2m: Array<{
          junctionInfo: M2MJunctionInfo;
          changes: {
            create: Record<string, unknown>[];
            update: Record<string, unknown>[];
            delete: (string | number)[];
          };
        }> = [];
        for (const [key, value] of Object.entries(rest)) {
          const ji = m2mJunctionMap[key];
          if (ji && isM2MChangesItem(value)) {
            m2m.push({ junctionInfo: ji, changes: value });
          } else {
            scalar[key] = value;
          }
        }
        return { scalar, m2m, extras };
      };

      if (mode === "edit" && id && afterSave === "copy") {
        // Save as Copy creates a new item from what the form shows and leaves
        // the original as it was loaded. It used to PATCH the original with
        // the edits (and flush its M2M changes) before creating the copy, so
        // the original took the copy's values — and kept them when the copy
        // then failed (a manual primary key has no value to copy).
        const copyData: Record<string, unknown> = { ...initialFormData, ...dataToSave };
        READ_ONLY_FIELDS.forEach((f) => {
          if (!stableDefaultValues[f]) delete copyData[f];
        });
        delete copyData[resolvedPk];
        // A concealed column reads back as a mask, never as the secret, and
        // formData holds that mask verbatim. Copying it would write the
        // literal asterisks into the new row — a guessable static token, or
        // a password hashed from "**********". Omit those keys so the new
        // record starts with no secret rather than a known one.
        for (const [key, val] of Object.entries(copyData)) {
          if (isConcealedValue(val)) delete copyData[key];
        }
        const copyResult = await itemsService.createOne(transformChanges ? transformChanges(copyData) : copyData);
        onSuccess?.({ ...copyData, id: copyResult?.[resolvedPk] });
        return;
      }

      if (mode === "edit" && id) {
        // Collect only changed fields. Self-persisting interfaces ("files")
        // are not columns: their junction rows are written after the item.
        const changedFields: Record<string, unknown> = {};
        const filesEntries: Array<{ field: Field; value: unknown }> = [];
        for (const [key, value] of Object.entries(dataToSave)) {
          if (initialFormData[key] === value) continue;
          const fieldDef = fields.find(f => f.field === key);
          if (isSelfPersistingInterface(fieldDef?.meta?.interface)) {
            if (fieldDef) filesEntries.push({ field: fieldDef, value });
            continue;
          }
          changedFields[key] = value;
        }
        const allChanged = transformChanges ? transformChanges(changedFields) : changedFields;

        const {
          scalar: changedData,
          m2m: m2mEntries,
          extras: changedExtras,
        } = splitData(allChanged);

        // Merge changed extra values onto the item's existing `extras` jsonb so
        // unchanged extras survive the partial update.
        if (Object.keys(changedExtras).length > 0) {
          if (!hasExtrasColumn) {
            throw new Error(
              missingExtrasColumnMessage(collection, t.form.errors.missingExtrasColumn),
            );
          }
          changedData[EXTRAS_COLUMN] = mergeExtras(
            initialFormData[EXTRAS_COLUMN],
            changedExtras,
          );
        }

        // Skip the PATCH when nothing scalar changed — avoids an unnecessary
        // round-trip (the backend skips the DB write and returns 200, but
        // the network call still costs latency).
        if (Object.keys(changedData).length > 0) {
          if (etagRef.current) {
            await itemsService.updateOne(id, changedData, {
              ifMatch: etagRef.current,
              onEtag: (e) => {
                etagRef.current = e;
              },
            });
          } else {
            await itemsService.updateOne(id, changedData);
          }
        }

        // Flush M2M changes via junction collection APIs
        await flushM2MChanges(id, m2mEntries);
        await flushFilesChanges(id, filesEntries);
        forgetPartialSave();

        // Clear M2M keys from form state so child interfaces (e.g. ListM2M)
        // receive value=undefined and reset their staged changes — prevents
        // stale "NEW" rows appearing alongside the just-fetched server records.
        // The saved state: the loaded values with the edits over them. A key
        // VForm dropped because its value went back to the loaded one keeps
        // the loaded value (formData alone would lose it from the baseline,
        // and the field would show empty after the save).
        const clearedFormData: Record<string, unknown> = { ...initialFormData, ...formData };
        for (const { junctionInfo: ji } of m2mEntries) {
          // find field name for this junction
          for (const [k, v] of Object.entries(m2mJunctionMap)) {
            if (v === ji) delete clearedFormData[k];
          }
        }

        // Persist the merged `extras` object into form state so the next edit
        // merges against the just-saved value, not the stale baseline.
        if (changedData[EXTRAS_COLUMN] !== undefined) {
          clearedFormData[EXTRAS_COLUMN] = changedData[EXTRAS_COLUMN];
        }

        setSuccess(true);
        setFormData(clearedFormData);
        setInitialFormData(clearedFormData); // Reset "hasEdits" baseline

        if (afterSave === "add-new") {
          onNavigateToCreate?.();
          return;
        }

        // Save and Stay: the item stays open, saved, with the success banner.
        // It fell through to onSuccess, and a host that leaves the page there
        // (the content item page goes to the list) left the item.
        if (afterSave === "stay") return;

        onSuccess?.({ ...dataToSave, id });
      } else {
        // Create mode: split out M2M before creating the parent record.
        // Self-persisting interfaces ("files") are not columns either: their
        // junction rows are written once the item exists.
        const cleanedDataToSave: Record<string, unknown> = {};
        const filesEntries: Array<{ field: Field; value: unknown }> = [];
        for (const [key, value] of Object.entries(dataToSave)) {
          const fieldDef = fields.find(f => f.field === key);
          if (isSelfPersistingInterface(fieldDef?.meta?.interface)) {
            if (fieldDef) filesEntries.push({ field: fieldDef, value });
            continue;
          }
          cleanedDataToSave[key] = value;
        }
        const {
          scalar: scalarData,
          m2m: m2mEntries,
          extras: createdExtras,
        } = splitData(transformChanges ? transformChanges(cleanedDataToSave) : cleanedDataToSave);

        // Merge all extra answers into the item's single `extras` jsonb column.
        if (Object.keys(createdExtras).length > 0) {
          if (!hasExtrasColumn) {
            throw new Error(
              missingExtrasColumnMessage(collection, t.form.errors.missingExtrasColumn),
            );
          }
          scalarData[EXTRAS_COLUMN] = createdExtras;
        }

        let newId: string | number | undefined;
        const created = createdItemRef.current;
        if (created) {
          // An earlier attempt created the item and then failed writing its
          // links. Retrying the create made the item a second time; reuse it
          // and write only what changed since.
          newId = created.id;
          const changedSince: Record<string, unknown> = {};
          for (const key of new Set([...Object.keys(created.sent), ...Object.keys(scalarData)])) {
            const next = key in scalarData ? scalarData[key] : (initialFormData[key] ?? null);
            if (JSON.stringify(next) !== JSON.stringify(created.sent[key])) changedSince[key] = next;
          }
          if (Object.keys(changedSince).length > 0) {
            await itemsService.updateOne(newId, changedSince);
          }
          created.sent = scalarData;
        } else {
          const result = await itemsService.createOne(scalarData);
          newId = result?.[resolvedPk] as string | number | undefined;
          if (newId != null) createdItemRef.current = { id: newId, sent: scalarData };
        }

        // Flush M2M and files changes now that we have the parent PK
        if (newId != null && m2mEntries.length > 0) {
          await flushM2MChanges(newId, m2mEntries);
        }
        if (newId != null && filesEntries.length > 0) {
          await flushFilesChanges(newId, filesEntries);
        }
        forgetPartialSave();

        if (afterSave === "add-new") {
          onSuccess?.({ ...scalarData, id: newId });
          onNavigateToCreate?.();
          // Start the next item here. A host that comes back to (or stays on)
          // this create form keeps this component with the same collection,
          // id and mode, so nothing reloads it: the values just saved and
          // the success banner stayed, and Create made the same item again.
          setFormData(initialFormData);
          return;
        }

        setSuccess(true);
        onSuccess?.({ ...scalarData, id: newId });
      }
    } catch (err) {
      console.error("Error saving item:", err);
      // apiRequest throws an ApiRequestError: its `errors` (DaaS validation
      // errors) feed the per-field messages, and its `detail` is the
      // backend's own sentence. The message alone was the raw response,
      // "API error: 500 - {"error":"…"}", and parseValidationErrors never saw
      // an `errors` array to read.
      const perFieldErrors = parseValidationErrors(err);
      // Server-side field validation: also show each failure next to its
      // field, as the browser-side check does.
      const serverFailures = fieldValidationFailures(err);
      if (serverFailures.length > 0) {
        setRuleErrors(
          serverFailures.map((f) => ({
            collection,
            field: f.field,
            type: f.rule === "required" ? "required" : "validation",
            code: FIELD_VALIDATION_FAILED,
            ...(f.message ? { message: f.message } : {}),
          })),
        );
      }
      const detail = err && typeof err === "object" ? (err as { detail?: unknown }).detail : undefined;
      const status = err && typeof err === "object" ? (err as { status?: unknown }).status : undefined;
      if (status === 409 && mode === "edit" && etagRef.current) {
        // Stale If-Match: keep the user's input and offer a reload.
        setStale(true);
        setError(null);
      } else if (Object.keys(perFieldErrors).length > 0) {
        // A field the server named in FIELD_VALIDATION_FAILED already shows
        // its message under the input; listing it again below the form
        // showed the same error twice.
        const shown = new Set(fields.map((f) => f.field));
        const inline = new Set(serverFailures.map((f) => f.field).filter((f) => shown.has(f)));
        setFieldErrors(
          Object.fromEntries(Object.entries(perFieldErrors).filter(([field]) => !inline.has(field))),
        );
        setError(t.form.errors.validationFailed);
      } else if (typeof detail === "string" && detail.trim()) {
        setError(detail);
      } else {
        setError(err instanceof Error ? err.message : t.form.errors.saveFailed);
      }
    } finally {
      setSaving(false);
    }
  };

  // After a 409: read the latest row (and its ETag), make it the baseline and
  // put the user's edits back over it, so nothing typed is lost.
  const reloadStale = async () => {
    if (!id) return;
    setReloadingStale(true);
    try {
      const edits: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(formData)) {
        if (initialFormData[key] !== value) edits[key] = value;
      }
      let etag: string | null = null;
      const latest = await new ItemsService(collection).readOne(id, fetchedFieldsRef.current, {
        onEtag: (e) => {
          etag = e;
        },
      });
      etagRef.current = etag;
      const baseline = flattenExtras({ ...initialFormData, ...latest }, EXTRAS_COLUMN);
      setInitialFormData(baseline);
      setFormData({ ...baseline, ...edits });
      setStale(false);
      setStaleLive(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.form.errors.loadFailed);
    } finally {
      setReloadingStale(false);
    }
  };

  // Live stale check: re-read only the ETag (the primary key column) on
  // focus and on an interval while visible.
  useEffect(() => {
    if (mode !== "edit" || id == null || staleCheckIntervalMs < 0 || typeof window === "undefined") return undefined;
    let cancelled = false;
    const check = async () => {
      const known = etagRef.current;
      if (!known || saving) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        let latest: string | null = null;
        await new ItemsService(collection).readOne(id, [fetchedFieldsRef.current?.[0] ?? "id"], {
          onEtag: (e) => {
            latest = e;
          },
        });
        if (!cancelled && latest && etagRef.current === known && latest !== known) setStaleLive(true);
      } catch {
        // A failed check says nothing; the save still catches a 409.
      }
    };
    const onFocus = () => void check();
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    const timer = staleCheckIntervalMs > 0 ? window.setInterval(() => void check(), staleCheckIntervalMs) : undefined;
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [mode, id, collection, staleCheckIntervalMs, saving]);

  // Submit form (primary save)
  //
  // Callers like ListO2M/ListM2M/SelectDropdownM2O render this form inside a
  // Mantine <Modal>, which portals its content outside the outer page form's
  // DOM subtree. React's synthetic event system still bubbles the `submit`
  // event along the *React* component tree (not the DOM tree) for portaled
  // content, so without stopPropagation() this submit would also reach an
  // ancestor page form's onSubmit — silently saving the parent record with a
  // stale changeset (before this form's onSuccess has staged the new/edited
  // item), even though the click only targeted this inner form.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!passesFieldRules()) return;
    await handleSave();
  };

  const formRef = useRef<HTMLFormElement>(null);

  // The fields' meta.required and meta.validation rules, checked before
  // every save (the button, the save options and their shortcuts). The items
  // API does not enforce them, so this check is what holds them: an item
  // that fails one is not sent, and each failing field shows its message.
  const passesFieldRules = (): boolean => {
    const errors = validateItem({ ...initialFormData, ...formData }, fields);
    setRuleErrors(errors);
    if (errors.length === 0) return true;
    setSuccess(false);
    setError(t.form.errors.validationFailed);
    return false;
  };

  // The save options (and their shortcuts) call the save directly, so the
  // browser's own check that the submit button gets (`required` and the other
  // constraints the rendered inputs declare) never ran: Save and Stay sent a
  // create without a required value. Run the same check first.
  const saveWithOption = (afterSave: "stay" | "add-new" | "copy") => {
    const form = formRef.current;
    if (form && !form.checkValidity()) {
      form.reportValidity();
      setSuccess(false);
      setError(t.form.errors.validationFailed);
      return;
    }
    if (!passesFieldRules()) return;
    void handleSave(afterSave);
  };

  // Keyboard shortcuts drawn in the save options menu: Ctrl/⌘+S is Save and
  // Stay, Ctrl/⌘+Shift+S is Save and Create New. Only for keys pressed in this
  // form's own fields: a dialog portaled out of it (a relational field's form
  // or picker) is not in its DOM, and its keys belong to that dialog.
  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (!showSaveOptions) return;
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "s") return;
    if (!(e.target instanceof Node) || !formRef.current?.contains(e.target)) return;
    // Never the browser's "Save page" dialog, even when there is nothing to save.
    e.preventDefault();
    e.stopPropagation();
    const action: SaveAction = e.shiftKey ? "save-and-add-new" : "save-and-stay";
    if (saving || disabledSaveOptions.includes(action)) return;
    saveWithOption(e.shiftKey ? "add-new" : "stay");
  };

  // Discard changes
  const handleDiscard = useCallback(() => {
    setFormData(initialFormData);
    setFieldErrors({});
    setRuleErrors([]);
    setSuccess(false);
    setError(null);
  }, [initialFormData]);

  // =========================================================================
  // Delete handler
  // =========================================================================
  const handleDelete = async () => {
    if (!id || mode !== "edit") return;

    setDeleting(true);
    setError(null);

    try {
      const itemsService = new ItemsService(collection);
      await itemsService.deleteOne(id);
      setDeleteConfirmOpen(false);
      onDelete?.();
    } catch (err) {
      console.error("Error deleting item:", err);
      setError(err instanceof Error ? err.message : t.form.errors.deleteFailed);
      setDeleteConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Whether to show the delete button
  const canShowDelete =
    (showDelete ?? (mode === "edit" && !!id)) && deleteAllowed;

  if (loading) {
    return (
      <Paper p="md" pos="relative" mih={200}>
        <LoadingOverlay visible />
      </Paper>
    );
  }

  return (
    <Paper p="md" data-testid="collection-form">
      {error && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="red"
          mb="md"
          data-testid="form-error"
        >
          {error}
        </Alert>
      )}

      {(stale || staleLive) && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="yellow"
          mb="md"
          data-testid="form-stale"
        >
          <Group justify="space-between" gap="sm">
            <Text size="sm" data-testid={stale ? "form-stale-message" : "form-stale-live"}>
              {stale ? t.form.errors.staleItem : t.form.errors.staleLive}
            </Text>
            <Button
              size="xs"
              variant="light"
              color="yellow"
              loading={reloadingStale}
              onClick={reloadStale}
              data-testid="form-stale-reload"
            >
              {t.form.errors.staleReload}
            </Button>
          </Group>
        </Alert>
      )}

      {permissionsFailed && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="red"
          mb="md"
          data-testid="form-permissions-error"
        >
          <Group justify="space-between" gap="sm">
            <Text size="sm">{t.form.errors.permissionsLoadFailed}</Text>
            <Button
              size="xs"
              variant="light"
              color="red"
              onClick={() => setPermissionsAttempt((attempt) => attempt + 1)}
              data-testid="form-permissions-retry"
            >
              {common.retry}
            </Button>
          </Group>
        </Alert>
      )}

      {success && (
        <Alert
          icon={<IconCheck size={16} />}
          color="green"
          mb="md"
          data-testid="form-success"
        >
          {!persist
            ? t.form.success.previewOnly
            : mode === "create" // NOSONAR: idiomatic tri-state ternary, not confusing nesting
            ? t.form.success.created
            : t.form.success.updated}
        </Alert>
      )}

      <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleFormKeyDown}>
        <Stack gap="md">
          {fields.length === 0 ? (
            <Text c="dimmed" ta="center" py="xl">
              {!saveAllowed
                ? interpolate(
                    mode === "create" // NOSONAR: idiomatic tri-state ternary, not confusing nesting
                      ? t.form.emptyState.noPermissionCreate
                      : t.form.emptyState.noPermissionEdit,
                    { collection },
                  )
                : interpolate(t.form.emptyState.noEditableFields, { collection })}
            </Text>
          ) : (
            <>
              {/* Relational fields in this form (ListO2M/M2M/M2A) open their
                  create / edit / select dialogs with these components. Built-in
                  defaults: a provider above (e.g. CollectionsRelationalProvider
                  with custom components) wins. */}
              <RelationalUIProvider defaults={collectionsRelationalUI}>
                {/* This form writes the junction rows of the item's "files"
                    fields on save; the files interface stages its changes. */}
                <ItemSaveHostProvider host={{ collection, primaryKey }}>
                  <VForm
                    collection={collection}
                    fields={fields}
                    modelValue={formData}
                    initialValues={initialFormData}
                    onUpdate={handleFormUpdate}
                    primaryKey={primaryKey}
                    locale={locale}
                    validationErrors={
                      externalFieldErrors && Object.keys(externalFieldErrors).length > 0
                        ? [
                            ...ruleErrors,
                            ...Object.entries(externalFieldErrors)
                              .filter(([field]) => !ruleErrors.some((e) => e.field === field))
                              .map(([field, message]) => ({
                                collection,
                                field,
                                type: "validation",
                                code: FIELD_VALIDATION_FAILED,
                                message,
                              })),
                          ]
                        : ruleErrors
                    }
                    disabled={readOnly || saving || !saveAllowed}
                    // NOT `loading={saving}`: VForm renders a skeleton while
                    // loading, which unmounts every field and remounts them when
                    // the save resolves — re-firing mount-time autofocus and
                    // scrolling the user back to that field, losing their place.
                    // `disabled` above already blocks input during the save.
                    showNoVisibleFields={false}
                  />
                </ItemSaveHostProvider>
              </RelationalUIProvider>
              {/* Per-field validation errors */}
              {Object.keys(fieldErrors).length > 0 && (
                <Stack gap={4} data-testid="form-field-errors">
                  {Object.entries(fieldErrors).map(([field, msg]) => (
                    <Alert
                      key={field}
                      icon={<IconAlertCircle size={14} />}
                      color="red"
                      variant="light"
                      p="xs"
                    >
                      <Text size="sm">
                        <strong>{field}</strong>: {msg}
                      </Text>
                    </Alert>
                  ))}
                </Stack>
              )}
            </>
          )}

          {!readOnly && (
          <Group justify="flex-end" mt="md">
            {canShowDelete && (
              <Button
                variant="subtle"
                color="red"
                onClick={() => setDeleteConfirmOpen(true)}
                leftSection={<IconTrash size={16} />}
                disabled={saving || deleting}
                data-testid="form-delete-btn"
                style={{ marginRight: "auto" }}
              >
                {t.form.actions.delete}
              </Button>
            )}
            {onCancel && (
              <Button
                variant="subtle"
                onClick={onCancel}
                leftSection={<IconX size={16} />}
                disabled={saving}
                data-testid="form-cancel-btn"
              >
                {t.form.actions.cancel}
              </Button>
            )}
            {/* inline gap: host themes may force Group gap via theme styles,
                which beats the gap prop; inline style wins over both */}
            <Group gap={0} style={{ gap: 0 }}>
              <Button
                type="submit"
                loading={saving}
                disabled={!isSavable || fields.length === 0}
                leftSection={<IconCheck size={16} />}
                data-testid="form-submit-btn"
                style={showSaveOptions ? { borderTopRightRadius: 0, borderBottomRightRadius: 0 } : undefined}
              >
                {mode === "create" ? t.form.actions.create : t.form.actions.save}
              </Button>
              {showSaveOptions && (
                <SaveOptions
                  disabledOptions={disabledSaveOptions}
                  disabled={saving}
                  onSaveAndStay={() => saveWithOption("stay")}
                  onSaveAndAddNew={() => saveWithOption("add-new")}
                  onSaveAsCopy={() => saveWithOption("copy")}
                  onDiscardAndStay={handleDiscard}
                  translations={translations}
                />
              )}
            </Group>
          </Group>
          )}
        </Stack>
      </form>

      {/* Delete confirmation modal */}
      <Modal
        opened={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title={t.form.deleteConfirm.title}
        centered
        size="sm"
        data-testid="delete-confirm-modal"
      >
        <Stack gap="md">
          <Text size="sm">{t.form.deleteConfirm.message}</Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={() => setDeleteConfirmOpen(false)}
              disabled={deleting}
            >
              {t.form.deleteConfirm.cancel}
            </Button>
            <Button
              color="red"
              onClick={handleDelete}
              loading={deleting}
              data-testid="delete-confirm-btn"
            >
              {t.form.deleteConfirm.confirm}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Paper>
  );
};

/**
 * The components relational interfaces need, as this form provides them to
 * its own fields: this form, a lazily loaded CollectionList picker and VForm.
 * Declared after CollectionForm (read only at render time). Exported for
 * CollectionsRelationalProvider, which loads this module on demand and takes
 * VForm from here (a relative dynamic import, not one of `@buildpad/ui-form`).
 */
export const collectionsRelationalUI: Readonly<RelationalUIComponents> = {
  CollectionForm,
  CollectionList: LazyCollectionList,
  FormRenderer: VForm,
};

// The pre-wired provider for standalone relational interfaces lives in its own
// module (it loads these components on demand); re-exported here so
// `import { CollectionsRelationalProvider } from '…/collection-form'` keeps working.
export { CollectionsRelationalProvider } from "./CollectionsRelationalProvider";
export type { CollectionsRelationalProviderProps } from "./CollectionsRelationalProvider";

export default CollectionForm;
