/**
 * CollectionList Component
 *
 * A dynamic list/table that fetches items from a collection.
 * Composes VTable for presentation (sorting, resize, reorder, selection)
 * with data fetching from FieldsService/apiRequest.
 *
 * Inspired by the DaaS content module's tabular layout:
 * - Integrated FilterPanel with active filter count badge
 * - Action toolbar: search, filter toggle, bulk actions, create button
 * - Pagination with configurable page sizes (10, 25, 50, 100)
 * - Permission-gated create/delete actions
 * - Field-type-aware cell rendering (booleans, dates, numbers, etc.)
 *
 * @package @buildpad/ui-collections
 */

"use client";

import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Collapse,
  Group,
  Menu,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  FieldsService,
  ItemsService,
  PermissionsService,
  apiRequest,
  useBuildpadI18n,
  useBuildpadTranslations,
} from "@buildpad/services";
import {
  getFieldDisplayName,
  interfaceRequiresChoices,
  interpolate,
  isNonFlatRelationalField,
  parseChoiceValues,
  resolveChoiceLabel,
  type CollectionsTranslations,
  type DeepPartial,
  type InterfaceChoice,
} from "@buildpad/utils";
import type { CollectionActionAccess } from "@buildpad/services";
import type { AnyItem, Field } from "@buildpad/types";
import type { Alignment, Header, HeaderRaw, Sort } from "@buildpad/ui-table";
import { VTable } from "@buildpad/ui-table";
import {
  IconAlertCircle,
  IconAlignCenter,
  IconAlignLeft,
  IconAlignRight,
  IconCheck,
  IconEyeOff,
  IconFilterOff,
  IconPlus,
  IconSortAscending,
  IconSortDescending,
  IconX,
} from "@tabler/icons-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CollectionListFooter } from "./CollectionListFooter";
import { CollectionListToolbar } from "./CollectionListToolbar";
import { DeleteConfirmModal } from "./DeleteConfirmModal";
import { FilterPanel } from "./FilterPanel";
import "./CollectionList.css";

export interface BulkAction {
  label: string;
  icon?: React.ReactNode;
  color?: string;
  /** Whether to show a confirmation dialog before executing */
  confirm?: boolean;
  /** Required permission action; bulk action is disabled when the user lacks this permission */
  requiredPermission?: "create" | "update" | "delete";
  /**
   * Receives the selected ids and, when the list has them loaded, the
   * selected rows themselves — so a consumer that needs the rows' fields
   * doesn't have to re-fetch data this list already rendered.
   */
  action: (
    selectedIds: (string | number)[],
    selectedRows?: Record<string, unknown>[],
  ) => void | Promise<void>;
}

/** Permission state exposed to consumers via onPermissionsLoaded */
export interface ListPermissionState {
  createAllowed: boolean;
  readAllowed: boolean;
  updateAllowed: boolean;
  deleteAllowed: boolean;
  archiveAllowed: boolean;
}

/** Archive filter mode for collections with an archive field */
export type ArchiveFilter = "all" | "archived" | "unarchived";

export interface CollectionListProps {
  /** Collection name to display */
  collection: string;
  /** Enable row selection */
  enableSelection?: boolean;
  /** Filter to apply (DaaS-style filter object) */
  filter?: Record<string, unknown>;
  /** Enable the integrated filter panel toggle */
  enableFilter?: boolean;
  /** Bulk actions for selected items */
  bulkActions?: BulkAction[];
  /** Fields to display (defaults to first 5 visible fields) */
  fields?: string[];
  /** Items per page */
  limit?: number;
  /** Enable search */
  enableSearch?: boolean;
  /** Enable column sorting */
  enableSort?: boolean;
  /** Enable column resize */
  enableResize?: boolean;
  /** Enable column reorder (drag headers) */
  enableReorder?: boolean;
  /** Enable header context menu (right-click for sort, align, hide) */
  enableHeaderMenu?: boolean;
  /** Enable inline "add field" button in header */
  enableAddField?: boolean;
  /** Enable the create (+) action button */
  enableCreate?: boolean;
  /** Primary key field name. If omitted, resolved from field metadata (schema.is_primary_key), falling back to "id". */
  primaryKeyField?: string;
  /** Row height in pixels */
  rowHeight?: number;
  /** Table spacing preset */
  tableSpacing?: "compact" | "cozy" | "comfortable";
  /** Archive field name (e.g. "status" or "archived"). When set, archive filter UI is shown. */
  archiveField?: string;
  /** Value that indicates an item is archived (default: "archived") */
  archiveValue?: string;
  /** Value that indicates an item is not archived (default: "draft") */
  unarchiveValue?: string;
  /** Callback when item row is clicked. Second argument is the item's primary key value. */
  onItemClick?: (item: AnyItem, primaryKey?: string | number) => void;
  /** Callback when "Create" button is clicked */
  onCreate?: () => void;
  /** Callback when "Edit" (row click or edit action) is triggered */
  onEdit?: (item: AnyItem) => void;
  /** Enable built-in delete functionality with confirmation */
  enableDelete?: boolean;
  /** Callback after successful delete (receives deleted IDs) */
  onDeleteSuccess?: (ids: (string | number)[]) => void;
  /** Callback when visible fields change */
  onFieldsChange?: (fields: string[]) => void;
  /** Column heading overrides, by field key (e.g. `{ date_created: 'Submitted' }`). */
  fieldLabels?: Record<string, string>;
  /** Sort the list starts with (e.g. `{ by: 'date_created', desc: true }` for newest first). */
  defaultSort?: Sort | null;
  /** Callback when sort changes */
  onSortChange?: (sort: Sort | null) => void;
  /** Callback when filter changes from the integrated FilterPanel */
  onFilterChange?: (filter: Record<string, unknown> | null) => void;
  /** Callback fired once permissions are resolved for the collection */
  onPermissionsLoaded?: (permissions: ListPermissionState) => void;
  /**
   * Custom cell renderer — called before the built-in field-type renderer.
   * Return a React node to override the cell, or null/undefined to fall through
   * to the default field-type-aware renderer.
   */
  renderCell?: (item: AnyItem, header: Header) => React.ReactNode | null | undefined;
  /**
   * Per-instance overrides of the `collections` dictionary namespace
   * (precedence: this prop > `BuildpadI18nProvider` > English defaults).
   * Forwarded to the toolbar, footer, filter panel and delete dialog.
   */
  translations?: DeepPartial<CollectionsTranslations>;
  /**
   * Request an exact row count instead of the server's default `estimated`
   * mode. Off by default — `estimated` is what keeps this component cheap on
   * a large primary collection view, and the meta.total_estimated pinning
   * above already corrects an *under*-count once a page contradicts it.
   *
   * It cannot correct an *over*-count on a full first page, though: a table
   * with stale or absent ANALYZE statistics (small, rarely-mutated
   * collections — think a roles table — are exactly what autovacuum's
   * threshold skips) can report a wildly inflated planner estimate that
   * nothing contradicts until pagination reaches a short page. Set this to
   * true for embeds that are always a small, human-browsed picker — e.g. the
   * "Add Existing" modal in ListM2M / ListO2M — where correctness is worth
   * far more than the marginal cost of a real count.
   */
  exactCount?: boolean;
  /**
   * Locale of the column headers (e.g. `'id'` or `'en-US'`), matched against
   * each field's `meta.translations` the way CollectionForm labels its fields.
   * A field without translations keeps its humanized name.
   */
  locale?: string;
}

// Audit fields (who/when created and updated). They are left out of the
// DEFAULT columns only: they stay in the field list, so "Add field", the
// filter panel and sorting still offer them — sorting by date_created is the
// usual reason someone reaches for them.
const SYSTEM_FIELDS = new Set([
  "user_created",
  "user_updated",
  "date_created",
  "date_updated",
]);

// Row height per spacing preset
const SPACING_HEIGHT: Record<string, number> = {
  compact: 32,
  cozy: 48,
  comfortable: 56,
};

/**
 * CollectionList - Dynamic list for displaying collection items.
 * Composes VTable for sorting, resize, reorder, selection, and context menu.
 */
export const CollectionList: React.FC<CollectionListProps> = ({
  collection,
  enableSelection = false,
  filter,
  enableFilter = false,
  bulkActions = [],
  fields: displayFields,
  limit: initialLimit = 10,
  enableSearch = true,
  enableSort = true,
  enableResize = true,
  enableReorder = true,
  enableHeaderMenu = true,
  enableAddField = true,
  enableCreate = false,
  primaryKeyField: primaryKeyFieldProp,
  rowHeight: rowHeightProp,
  tableSpacing = "cozy",
  archiveField,
  archiveValue = "archived",
  unarchiveValue = "draft",
  onItemClick,
  onCreate,
  onEdit,
  enableDelete = false,
  onDeleteSuccess,
  onFieldsChange,
  defaultSort,
  fieldLabels,
  onSortChange: onSortChangeProp,
  onFilterChange,
  onPermissionsLoaded,
  renderCell: consumerRenderCell,
  translations,
  exactCount = false,
  locale,
}) => {
  // ----- Strings & formatters (prop > provider dictionary > English defaults) -----
  const t = useBuildpadTranslations((d) => d.collections, translations);
  const common = useBuildpadTranslations((d) => d.common);
  const { formatDate, formatDateTime, formatNumber, formatCount } = useBuildpadI18n();

  // ----- Data state -----
  const [allFields, setAllFields] = useState<Field[]>([]);
  // PK column resolved from field metadata (schema.is_primary_key); null until fields load
  const [resolvedPk, setResolvedPk] = useState<string | null>(null);
  const primaryKeyField = primaryKeyFieldProp ?? resolvedPk ?? "id";
  const [visibleFieldKeys, setVisibleFieldKeys] = useState<string[]>([]);
  const [items, setItems] = useState<AnyItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [filterCount, setFilterCount] = useState(0);
  const [selectedItems, setSelectedItems] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ----- Pagination & search state -----
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(initialLimit);
  const [search, setSearch] = useState("");

  // ----- Sort state -----
  const [sort, setSort] = useState<Sort>(defaultSort ?? { by: null, desc: false });

  // ----- Archive filter state -----
  const [archiveFilterMode, setArchiveFilterMode] = useState<ArchiveFilter>("all");

  // ----- Filter panel state -----
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [internalFilter, setInternalFilter] = useState<Record<string, unknown> | null>(null);

  // ----- Delete state -----
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingIds, setDeletingIds] = useState<(string | number)[]>([]);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ----- Header state (for resize/reorder persistence) -----
  const [headerOverrides, setHeaderOverrides] = useState<
    Record<string, Partial<HeaderRaw>>
  >({});

  // Identifies the newest list request, so responses that arrive out of order
  // can be dropped instead of overwriting fresher state.
  const loadRequestRef = useRef(0);

  // Best known total for the current query (collection + search + filters).
  // On a large collection DaaS reports the planner's estimate and only proves
  // the real total when a page contradicts it (meta.total_estimated: false).
  // That proof is pinned here so later estimated responses cannot resurrect
  // pages the server already disproved — without it, walking back to page 1
  // brings the estimate, and its phantom tail of page buttons, straight back.
  // A ref rather than state: loadItems reads it when a response lands, and
  // routing it through state would put it in loadItems' dependency list,
  // refiring the fetch effect on every pin update.
  const exactTotalRef = useRef<number | null>(null);

  // ----- Computed row height -----
  const rowHeight = rowHeightProp ?? SPACING_HEIGHT[tableSpacing] ?? 48;

  // ----- Permission state (mirrors DaaS useCollectionPermissions) -----
  // Fetched from GET /permissions/me via PermissionsService.loadMyCollectionAccess().
  // An administrator has full access; anyone else has what the map grants, so
  // an empty map (no grants) grants nothing. A failed load grants nothing
  // either, also to an administrator, and shows a load error with a Retry
  // until a load succeeds.
  const [createAllowed, setCreateAllowed] = useState(true);
  const [updateAllowed, setUpdateAllowed] = useState(true);
  const [deleteAllowed, setDeleteAllowed] = useState(true);
  const [permissionsFailed, setPermissionsFailed] = useState(false);
  // Bumped by Retry: reruns the load below, asking /permissions/me again.
  const [permissionsAttempt, setPermissionsAttempt] = useState(0);
  const [retryingPermissions, setRetryingPermissions] = useState(false);

  // =========================================================================
  // Load fields + permissions in parallel (avoids race condition)
  // =========================================================================
  useEffect(() => {
    let cancelled = false;

    const loadFieldsAndPermissions = async () => {
      try {
        // Fetch fields + full collection access in parallel. A failed
        // permissions load is not a failed list: the rows still show, with
        // the load error and no write control.
        let permissionsLoaded = true;
        const [fieldsResult, collectionAccess] = await Promise.all([
          new FieldsService().readAll(collection),
          PermissionsService.loadMyCollectionAccess(permissionsAttempt > 0).catch(() => {
            permissionsLoaded = false;
            return {};
          }),
        ]);

        if (cancelled) return;
        setPermissionsFailed(!permissionsLoaded);

        // ── Derive CRUD permission flags (mirrors DaaS useCollectionPermissions) ──
        // Admin users get full access; otherwise check specific collection
        // permissions. Who is an administrator is only known from a load that
        // succeeded: after a failure the cached flag may be an old answer.
        const accessMap = (collectionAccess ?? {}) as Record<string, Record<string, CollectionActionAccess>>;
        const access = accessMap[collection] || {};
        const isAdmin = permissionsLoaded && PermissionsService.isAdmin;

        const readAccess: CollectionActionAccess | undefined = access.read;
        const createAccess: CollectionActionAccess | undefined = access.create;
        const updateAccess: CollectionActionAccess | undefined = access.update;
        const deleteAccess: CollectionActionAccess | undefined = access.delete;

        // An empty map (no grants, or a failed /permissions/me) grants a
        // non-administrator nothing. Treating it as full access enabled Create
        // and Delete for a user with no permissions at all.
        const canCreate = isAdmin || !!createAccess;
        const canUpdate = isAdmin || !!updateAccess;
        const canDelete = isAdmin || !!deleteAccess;

        setCreateAllowed(canCreate);
        setUpdateAllowed(canUpdate);
        setDeleteAllowed(canDelete);

        // Determine archive permission (like DaaS: requires update + archive field in writable fields)
        let canArchive = false;
        if (archiveField && canUpdate) {
          if (isAdmin) {
            canArchive = true;
          } else if (updateAccess?.fields) {
            canArchive = updateAccess.fields.includes("*") || updateAccess.fields.includes(archiveField);
          }
        }

        // Notify consumer of resolved permissions
        if (!cancelled) {
          onPermissionsLoaded?.({
            createAllowed: canCreate,
            readAllowed: isAdmin || !!readAccess,
            updateAllowed: canUpdate,
            deleteAllowed: canDelete,
            archiveAllowed: canArchive,
          });
        }

        // ── Readable fields (for column filtering) ──
        let permFields: string[] | null = null;
        if (!isAdmin && readAccess) {
          permFields = readAccess.fields ?? null;
          if (permFields && permFields.includes("*")) permFields = null;
        }
        // All non-hidden, non-alias fields (audit fields included)
        let visible = fieldsResult.filter((f: Field) => {
          if (f.type === "alias") return false;
          // Some DaaS backends don't mark O2M/M2M/M2A relational fields with
          // type: "alias" even though they have no real flat column value —
          // the reliable signal is meta.special / meta.interface instead.
          // Requesting one of these bare in fields= (instead of as a proper
          // nested embed the list view doesn't build) 500s the backend, e.g.
          // "column pages_blocks_1.undefined does not exist" for an M2A
          // field whose type happens to report as "text". select-dropdown-m2o
          // is deliberately NOT excluded — M2O fields normally back a real FK
          // column and select fine as a bare field.
          if (isNonFlatRelationalField(f)) return false;
          const isHidden = f.meta?.hidden ?? (f as unknown as Record<string, unknown>).hidden;
          if (isHidden) return false;
          return true;
        });

        // Apply read permission field filter
        const hasRestriction = permFields !== null && permFields.length > 0;
        if (hasRestriction) {
          const accessibleSet = new Set(permFields);
          visible = visible.filter((f) => accessibleSet.has(f.field));
        }

        setAllFields(visible);

        // Resolve the collection's real PK column from field metadata so
        // non-`id` primary keys work (fields=, aggregate[count]=, row keys).
        const schemaPk = fieldsResult.find(
          (f: Field) => f.schema?.is_primary_key,
        )?.field;
        const pkField = primaryKeyFieldProp ?? schemaPk ?? "id";
        setResolvedPk(schemaPk ?? "id");

        // Default columns: the first five non-audit fields. Falls back to the
        // audit fields only when a collection has nothing else to show.
        const nonAudit = visible.filter((f: Field) => !SYSTEM_FIELDS.has(f.field));
        const defaultFields = (nonAudit.length > 0 ? nonAudit : visible)
          .slice(0, 5)
          .map((f: Field) => f.field);

        // Set initial visible columns (already permission-filtered)
        if (displayFields) {
          const keys = hasRestriction
            ? displayFields.filter((k) => new Set(permFields!).has(k))
            : displayFields;
          setVisibleFieldKeys(
            keys.length > 0
              ? keys
              : defaultFields,
          );
        } else {
          const initial = [...defaultFields];
          // Always include PK if visible
          if (
            !initial.includes(pkField) &&
            visible.some((f) => f.field === pkField)
          ) {
            initial.unshift(pkField);
          }
          setVisibleFieldKeys(initial);
        }

        // If no visible fields remain, stop loading with a clear message
        if (visible.length === 0 && !cancelled) {
          setError(interpolate(t.list.errors.noVisibleFields, { collection }));
          setLoading(false);
        }
      } catch (err) {
        console.error("Error loading fields:", err);
        if (!cancelled) {
          setError(t.list.errors.loadFieldsFailed);
          setLoading(false);
        }
      } finally {
        if (!cancelled) setRetryingPermissions(false);
      }
    };

    loadFieldsAndPermissions();
    return () => {
      cancelled = true;
    };
  }, [collection, displayFields, primaryKeyFieldProp, t, permissionsAttempt]);

  const retryPermissions = useCallback(() => {
    setRetryingPermissions(true);
    setPermissionsAttempt((attempt) => attempt + 1);
  }, []);

  // =========================================================================
  // Merge external filter prop with internal FilterPanel filter
  // =========================================================================
  const mergedFilter = useMemo<Record<string, unknown> | null>(() => {
    const filters: Record<string, unknown>[] = [];
    if (filter && Object.keys(filter).length > 0) filters.push(filter);
    if (internalFilter && Object.keys(internalFilter).length > 0) filters.push(internalFilter);
    if (filters.length === 0) return null;
    if (filters.length === 1) return filters[0];
    return { _and: filters };
  }, [filter, internalFilter]);

  // Count active filter rules for badge display
  const activeFilterCount = useMemo(() => {
    if (!internalFilter) return 0;
    const countRules = (obj: Record<string, unknown>): number => {
      if (obj._and && Array.isArray(obj._and)) return (obj._and as Record<string, unknown>[]).reduce((n, r) => n + countRules(r), 0);
      if (obj._or && Array.isArray(obj._or)) return (obj._or as Record<string, unknown>[]).reduce((n, r) => n + countRules(r), 0);
      return 1;
    };
    return countRules(internalFilter);
  }, [internalFilter]);

  // Clear selection when collection changes
  useEffect(() => {
    setSelectedItems([]);
    setInternalFilter(null);
    setFilterPanelOpen(false);
    setSearch("");
    setPage(1);
  }, [collection]);

  // A pinned exact total describes one specific set of matching rows — any
  // change to what matches invalidates it. Deletes through this list clear it
  // in handleDeleteConfirm; the refresh button clears it in handleRefresh, as
  // the escape hatch for rows added or removed outside this component.
  useEffect(() => {
    exactTotalRef.current = null;
  }, [collection, search, mergedFilter, archiveField, archiveFilterMode, archiveValue]);

  // =========================================================================
  // Load items (page data only — counts are fetched separately)
  // =========================================================================
  const loadItems = useCallback(async () => {
    if (visibleFieldKeys.length === 0) return;
    // Responses are not cancelled, so a slow one can land after the user has
    // already moved on. Ignoring anything but the newest matters more now that
    // a response can move the page itself: a stale one would otherwise drag the
    // user off the page they just chose.
    const requestId = ++loadRequestRef.current;
    const isStale = () => requestId !== loadRequestRef.current;
    // Set when this load ends by moving to a different page: the refetch that
    // follows owns the loading state, so releasing it here would blink the
    // table between the two.
    let steppedBack = false;
    try {
      setLoading(true);
      setError(null);

      const query: Record<string, unknown> = {
        limit,
        page,
      };
      if (exactCount) {
        query.count = "exact";
      }

      // Fields to fetch — always include PK
      const fieldsToFetch = [...visibleFieldKeys];
      if (!fieldsToFetch.includes(primaryKeyField)) {
        fieldsToFetch.unshift(primaryKeyField);
      }
      // DaaS expects CSV format, not JSON arrays
      query.fields = fieldsToFetch.join(',');

      // Filter — combine merged filter (external + internal) with archive filter
      const combinedFilters: Record<string, unknown>[] = [];
      if (mergedFilter && Object.keys(mergedFilter).length > 0) {
        combinedFilters.push(mergedFilter);
      }
      // Archive filter
      if (archiveField && archiveFilterMode !== "all") {
        if (archiveFilterMode === "archived") {
          combinedFilters.push({ [archiveField]: { _eq: archiveValue } });
        } else {
          combinedFilters.push({ [archiveField]: { _neq: archiveValue } });
        }
      }
      if (combinedFilters.length === 1) {
        query.filter = combinedFilters[0];
      } else if (combinedFilters.length > 1) {
        query.filter = { _and: combinedFilters };
      }

      // Search
      if (search) {
        query.search = search;
      }

      // Sort
      if (sort.by) {
        query.sort = sort.desc ? `-${sort.by}` : sort.by;
      }

      const queryString = new URLSearchParams(
        Object.entries(query)
          .filter(([, v]) => v !== undefined && v !== null)
          .map(([k, v]) => [
            k,
            typeof v === "object" ? JSON.stringify(v) : String(v), // NOSONAR: object case is already handled by this ternary
          ]),
      ).toString();

      const rawResponse = await apiRequest<
        { data: Record<string, unknown>[]; meta?: { page?: number; limit?: number; total?: number; total_estimated?: boolean } } | Record<string, unknown>[]
      >(`/api/items/${collection}${queryString ? `?${queryString}` : ""}`);

      if (isStale()) return;

      if (Array.isArray(rawResponse)) {
        setItems(rawResponse);
        setFilterCount(rawResponse.length);
      } else {
        // DaaS returns meta.total = total matching rows (ignoring pagination)
        const reported = rawResponse.meta?.total;
        const fetched =
          typeof reported === "number" && Number.isFinite(reported)
            ? reported
            : null;

        // total_estimated: false is the server's guarantee that this total is
        // exact, so it outranks every estimate that follows: pin it, and while
        // a pin exists ignore estimated totals entirely — they come from the
        // same stale statistics the pin already corrected. Exact responses
        // keep refreshing the pin (the last page, any short page, every small
        // collection), so it tracks the freshest proven number. A server that
        // never sends the flag never pins, and behaves exactly as before.
        if (fetched !== null && rawResponse.meta?.total_estimated === false) {
          exactTotalRef.current = fetched;
        }
        const total = exactTotalRef.current ?? fetched;

        // The total can shrink under us — rows deleted since the page was
        // rendered, or, on a large collection where DaaS reports the planner's
        // estimate, a total the server has just corrected downwards. Either way
        // the current page can end up past the end of the collection, showing
        // an empty table beneath a footer that claims rows. Step back to the
        // last page that exists instead of stranding the user there.
        //
        // Only a total we can actually count pages from may move the user, and
        // the overshot page is never painted: the refetch is already on its way,
        // so committing its empty rows would flash the very state this avoids.
        const lastPage = total === null ? page : Math.max(1, Math.ceil(total / limit));
        if (page > lastPage) {
          steppedBack = true;
          setFilterCount(total ?? 0);
          setPage(lastPage);
          return;
        }

        setItems(rawResponse.data || []);
        setFilterCount(total ?? rawResponse.data?.length ?? 0);
      }
    } catch (err) {
      if (isStale()) return;
      console.error("Error loading items:", err);
      setError(err instanceof Error ? err.message : t.list.errors.loadItemsFailed);
      setItems([]);
    } finally {
      if (!steppedBack && !isStale()) setLoading(false);
    }
  }, [
    collection,
    visibleFieldKeys,
    mergedFilter,
    limit,
    page,
    search,
    sort,
    primaryKeyField,
    archiveField,
    archiveFilterMode,
    archiveValue,
    exactCount,
    t,
  ]);

  // =========================================================================
  // Aggregate count: total records in the collection (no user filter/search)
  // Filtered count (filterCount) is extracted from meta.total in loadItems.
  // =========================================================================
  const getTotalCount = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        "aggregate[count]": primaryKeyField,
      });
      const response = await apiRequest<{
        data: Array<{ count: Record<string, number> }>;
      }>(`/api/items/${collection}?${params.toString()}`);
      const count = Number(response.data?.[0]?.count?.[primaryKeyField] ?? 0);
      setTotalCount(count);
    } catch {
      // Non-critical — keep existing totalCount
    }
  }, [collection, primaryKeyField]);

  useEffect(() => {
    if (visibleFieldKeys.length > 0) {
      loadItems();
    }
  }, [loadItems, visibleFieldKeys.length]);

  // Fetch total count once the PK is known (prop or resolved from field metadata)
  useEffect(() => {
    if (primaryKeyFieldProp || resolvedPk) {
      getTotalCount();
    }
  }, [getTotalCount, primaryKeyFieldProp, resolvedPk]);

  // Reset page on search/filter change
  useEffect(() => {
    setPage(1);
  }, [search, filter, internalFilter]);

  // Permission-filtered field list (allFields is already filtered by permissions
  // in the combined load effect above, so permittedFields === allFields)
  const permittedFields = useMemo<Field[]>(() => allFields, [allFields]);

  // Choice-authoring fields, resolved once per field-set rather than per cell.
  // Without this the label lookup is a linear scan inside every rendered cell:
  // a 100-row list over a 50-choice column is thousands of comparisons per
  // render, each miss allocating two throwaway strings.
  //
  // Keyed on the field's INTERFACE, not on the presence of `options.choices`.
  // Those are different axes, and keying on the latter made a uuid (or any
  // other) field that merely carries choices lose its own renderer.
  const choicesByField = useMemo(() => {
    const map = new Map<string, InterfaceChoice[]>();
    for (const f of permittedFields) {
      if (!interfaceRequiresChoices(f.meta?.interface ?? "")) continue;
      const raw = f.meta?.options?.choices;
      // A non-array here (a backend that stringified meta.options) would
      // otherwise pass a `.length > 0` guard and then throw inside the row.
      if (!Array.isArray(raw) || raw.length === 0) continue;
      map.set(f.field, raw as InterfaceChoice[]);
    }
    return map;
  }, [permittedFields]);

  // =========================================================================
  // Build VTable headers from field metadata
  // =========================================================================
  const headers = useMemo<HeaderRaw[]>(() => {
    return visibleFieldKeys.map((key) => {
      const fieldMeta = permittedFields.find((f) => f.field === key);
      const overrides = headerOverrides[key] || {};
      // Use field.meta?.field (display name) or humanize the key.
      // DaaS uses field `name` for display; DaaS uses meta.note as a tooltip.
      // The header text should be the humanized field name, not the note.
      // A field with meta.translations is named by them, for `locale`, as
      // its form label is (the headers ignored them).
      const label =
        fieldLabels?.[key] ||
        (fieldMeta as Record<string, unknown> | undefined)?.name as string ||
        (fieldMeta?.meta?.translations?.length ? getFieldDisplayName(fieldMeta, locale) : "") ||
        key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());

      return {
        text: label,
        value: key,
        sortable: enableSort,
        align: (overrides.align as Alignment) || "left",
        width: overrides.width ?? null,
        // Attach field metadata for consumers and renderCell
        description: fieldMeta?.meta?.note || undefined,
        field: fieldMeta,
        ...overrides,
      } as HeaderRaw;
    });
  }, [visibleFieldKeys, permittedFields, headerOverrides, enableSort, locale, fieldLabels]);

  // =========================================================================
  // Derived / computed
  // =========================================================================
  // Pagination is driven by filterCount (= items matching current filter/search),
  // mirroring DaaS: totalPages = ceil(itemCount / limit)
  const totalPages = Math.max(1, Math.ceil(filterCount / limit));
  const selectedIds = useMemo(() => {
    return selectedItems.map((item) =>
      typeof item === "object" && item !== null
        ? (item as AnyItem)[primaryKeyField]
        : item,
    ) as (string | number)[];
  }, [selectedItems, primaryKeyField]);

  // =========================================================================
  // Field add/remove helpers
  // =========================================================================
  const addField = useCallback(
    (fieldKey: string) => {
      setVisibleFieldKeys((prev) => {
        if (prev.includes(fieldKey)) return prev;
        const next = [...prev, fieldKey];
        onFieldsChange?.(next);
        return next;
      });
    },
    [onFieldsChange],
  );

  const removeField = useCallback(
    (fieldKey: string) => {
      setVisibleFieldKeys((prev) => {
        const next = prev.filter((k) => k !== fieldKey);
        onFieldsChange?.(next);
        return next;
      });
    },
    [onFieldsChange],
  );

  // =========================================================================
  // Header context menu actions
  // =========================================================================
  const handleAlignChange = useCallback(
    (fieldKey: string, align: Alignment) => {
      setHeaderOverrides((prev) => ({
        ...prev,
        [fieldKey]: { ...prev[fieldKey], align },
      }));
    },
    [],
  );

  const handleSortChange = useCallback(
    (newSort: Sort | null) => {
      const s = newSort ?? { by: null, desc: false };
      setSort(s);
      onSortChangeProp?.(s);
    },
    [onSortChangeProp],
  );

  const handleHeadersChange = useCallback((newHeaders: HeaderRaw[]) => {
    // Persist width/align overrides
    const overrides: Record<string, Partial<HeaderRaw>> = {};
    newHeaders.forEach((h) => {
      overrides[h.value] = {};
      if (h.width) overrides[h.value].width = h.width;
      if (h.align && h.align !== "left") overrides[h.value].align = h.align;
    });
    setHeaderOverrides((prev) => ({ ...prev, ...overrides }));
    // Update visible field order — only when it changed. A resize calls this
    // on every pointer move with the same columns; a new (equal) array each
    // time re-created loadItems and refetched the page once per move.
    const nextKeys = newHeaders.map((h) => h.value);
    setVisibleFieldKeys((prev) =>
      prev.length === nextKeys.length && prev.every((key, i) => key === nextKeys[i])
        ? prev
        : nextKeys,
    );
  }, []);

  // =========================================================================
  // Render header context menu (right-click)
  // =========================================================================
  const renderHeaderContextMenu = useCallback(
    (header: Header) => {
      if (!enableHeaderMenu) return null;
      // VTable draws this in its own popup, not inside a Mantine <Menu>, so
      // no Menu.* part may be used here: Menu.Label threw "Menu component was
      // not found in the tree" and took the page down on a right-click.
      return (
        <div className="collection-list-context-menu" role="menu">
          {/* Sort */}
          <Text size="xs" c="dimmed" fw={500} className="collection-list-context-menu-label">
            {t.list.headerMenu.sort}
          </Text>
          <div
            role="menuitem"
            tabIndex={0}
            className="mantine-Menu-item collection-list-context-menu-item"
            onClick={() => handleSortChange({ by: header.value, desc: false })}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleSortChange({ by: header.value, desc: false });
              }
            }}
          >
            <IconSortAscending size={14} />
            <Text size="sm">{t.list.headerMenu.sortAscending}</Text>
          </div>
          <div
            role="menuitem"
            tabIndex={0}
            className="mantine-Menu-item collection-list-context-menu-item"
            onClick={() => handleSortChange({ by: header.value, desc: true })}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleSortChange({ by: header.value, desc: true });
              }
            }}
          >
            <IconSortDescending size={14} />
            <Text size="sm">{t.list.headerMenu.sortDescending}</Text>
          </div>

          <div className="collection-list-context-menu-divider" />

          {/* Alignment */}
          <Text size="xs" c="dimmed" fw={500} className="collection-list-context-menu-label">
            {t.list.headerMenu.alignment}
          </Text>
          {[
            {
              align: "left" as Alignment,
              icon: <IconAlignLeft size={14} />,
              label: t.list.headerMenu.alignLeft,
            },
            {
              align: "center" as Alignment,
              icon: <IconAlignCenter size={14} />,
              label: t.list.headerMenu.alignCenter,
            },
            {
              align: "right" as Alignment,
              icon: <IconAlignRight size={14} />,
              label: t.list.headerMenu.alignRight,
            },
          ].map(({ align, icon, label }) => (
            <div
              key={align}
              role="menuitem"
              tabIndex={0}
              className={`mantine-Menu-item collection-list-context-menu-item${
                header.align === align ? " active" : ""
              }`}
              onClick={() => handleAlignChange(header.value, align)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleAlignChange(header.value, align);
                }
              }}
            >
              {icon}
              <Text size="sm">{label}</Text>
            </div>
          ))}

          <div className="collection-list-context-menu-divider" />

          {/* Hide field */}
          <div
            role="menuitem"
            tabIndex={0}
            className="mantine-Menu-item collection-list-context-menu-item danger"
            onClick={() => removeField(header.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                removeField(header.value);
              }
            }}
          >
            <IconEyeOff size={14} />
            <Text size="sm">{t.list.headerMenu.hideField}</Text>
          </div>
        </div>
      );
    },
    [enableHeaderMenu, handleSortChange, handleAlignChange, removeField, t],
  );

  // =========================================================================
  // "Add field" button for header append slot
  // =========================================================================
  const hiddenFields = useMemo(() => {
    return permittedFields.filter((f) => !visibleFieldKeys.includes(f.field));
  }, [permittedFields, visibleFieldKeys]);

  // =========================================================================
  // =========================================================================
  // Field-type-aware cell renderer
  // Mirrors DaaS adjustFieldsForDisplays — booleans show icons,
  // dates/timestamps are formatted, numbers use locale, relations show FK.
  // Consumer renderCell is called first; if it returns non-null the result is used.
  // =========================================================================
  const fieldTypeRenderCell = useCallback(
    (item: Record<string, unknown>, header: Header): React.ReactNode | null => {
      if (consumerRenderCell) {
        const consumerResult = consumerRenderCell(item as AnyItem, header);
        if (consumerResult !== null && consumerResult !== undefined) return consumerResult;
      }
      const fieldMeta = permittedFields.find((f) => f.field === header.value);
      if (!fieldMeta) return null; // fall back to VTable default

      const value = item[header.value];
      if (value === null || value === undefined) return null; // VTable shows "—"

      const fieldType = fieldMeta.type;

      // ---------- Choice-authoring interfaces (resolve to label, not raw value) ----------
      // Deliberately BEFORE the type chain below. This dispatches on the
      // field's interface, a different axis from the column type the rest of
      // the chain switches on, so its reachability must not depend on which
      // type branches happen to sit above it. Placed inside the chain, a
      // numeric or boolean choice field never reached it at all — the numeric
      // branch even re-formatted the value through toLocaleString(), showing
      // "1,000" for a choice valued 1000: neither the label nor the raw value.
      const fieldChoices = choicesByField.get(header.value);
      if (fieldChoices) {
        // Storage shape is inferred from the observed value, not the declared
        // type: some backends report the underlying column type instead of the
        // abstract "csv" one, so a multi-select can arrive as an array, as a
        // JSON array still encoded as a string, or as csv.
        const arrayValue = parseChoiceValues(value, fieldChoices);

        if (arrayValue) {
          // Nullish entries are dropped rather than stringified: the top-level
          // value is already guarded this way, and without it a json array
          // holding a null rendered a badge reading the literal text "null".
          const entries = arrayValue.filter((v) => v !== null && v !== undefined);
          if (entries.length === 0) return null;
          return (
            <Group gap={4} wrap="nowrap">
              {entries.slice(0, 3).map((v, i) => (
                <Badge
                  key={`${String(v)}-${i}`}
                  variant="light"
                  size="sm"
                  color="gray"
                  style={{ textTransform: "none", minWidth: 0 }}
                >
                  {resolveChoiceLabel(fieldChoices, v) ?? String(v ?? "")}
                </Badge>
              ))}
              {entries.length > 3 && (
                // Never the element that gets clipped: it is last in a
                // nowrap row, so in a narrow column the count of what is
                // hidden would itself be the first thing hidden.
                <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
                  {interpolate(t.list.cell.moreChoices, { count: formatNumber(entries.length - 3) })}
                </Text>
              )}
            </Group>
          );
        }

        const label = resolveChoiceLabel(fieldChoices, value);
        if (label !== undefined) {
          // An empty label would render a blank cell, indistinguishable from a
          // rendering failure; defer to the table's own placeholder instead.
          if (label === "") return null;
          return (
            <Text size="sm" truncate="end">
              {label}
            </Text>
          );
        }

        // Nothing here reads as a configured choice. A json column keeps the
        // JSON badge the type chain below gives it — stringifying an
        // unrecognised payload would print raw JSON into the cell. Every other
        // type falls back to showing the value as stored.
        if (fieldType !== "json") {
          const raw = typeof value === "object" ? JSON.stringify(value) : String(value); // NOSONAR: object branch is guarded above; Sonar doesn't narrow the ternary's else branch
          if (raw === "") return null;
          return (
            <Text size="sm" truncate="end">
              {raw}
            </Text>
          );
        }
      }

      // ---------- Boolean ----------
      if (fieldType === "boolean") {
        return value ? (
          <IconCheck size={16} color="var(--mantine-color-green-6)" aria-label={t.list.cell.booleanTrue} />
        ) : (
          <IconX size={16} color="var(--mantine-color-gray-4)" aria-label={t.list.cell.booleanFalse} />
        );
      }

      // ---------- Datetime / Timestamp / Date ----------
      if (
        fieldType === "timestamp" ||
        fieldType === "dateTime" ||
        fieldType === "date"
      ) {
        try {
          const dateObj = new Date(value as string);
          if (Number.isNaN(dateObj.getTime())) return null;
          if (fieldType === "date") {
            return (
              <Text size="sm" truncate="end">
                {formatDate(dateObj, { year: "numeric", month: "numeric", day: "numeric" })}
              </Text>
            );
          }
          return (
            <Text size="sm" truncate="end">
              {formatDateTime(dateObj, {
                year: "numeric",
                month: "numeric",
                day: "numeric",
                hour: "numeric",
                minute: "numeric",
                second: "numeric",
              })}
            </Text>
          );
        } catch {
          return null;
        }
      }

      // ---------- Integer / Float / Decimal / BigInteger ----------
      if (
        fieldType === "integer" ||
        fieldType === "float" ||
        fieldType === "decimal" ||
        fieldType === "bigInteger"
      ) {
        const num = Number(value);
        if (!Number.isNaN(num)) {
          return (
            <Text size="sm" truncate="end">
              {formatNumber(num)}
            </Text>
          );
        }
        return null;
      }

      // ---------- JSON (display as badge) ----------
      if (fieldType === "json") {
        return (
          <Badge variant="light" size="sm" color="gray">
            {t.list.cell.jsonBadge}
          </Badge>
        );
      }

      // ---------- UUID (truncate) ----------
      if (fieldType === "uuid") {
        const str = typeof value === "object" ? JSON.stringify(value) : String(value); // NOSONAR: object branch is guarded above; Sonar doesn't narrow the ternary's else branch
        return (
          <Tooltip label={str} openDelay={300}>
            <Text size="sm" truncate="end" style={{ maxWidth: 120 }}>
              {interpolate(t.list.cell.truncated, { value: str.substring(0, 8) })}
            </Text>
          </Tooltip>
        );
      }

      // ---------- Collection Item Dropdown Interface ----------
      if (fieldMeta.meta?.interface === "collection-item-dropdown") {
        let parsed = value;
        if (typeof value === "string" && value.trim().startsWith("{")) {
          try {
            parsed = JSON.parse(value);
          } catch {
            // treat as raw string
          }
        }
        
        if (typeof parsed === "object" && parsed !== null && "key" in parsed) {
          const keyVal = String(parsed.key);
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(keyVal);
          
          if (isUuid) {
            return (
              <Tooltip label={keyVal} openDelay={300}>
                <Badge variant="light" size="sm" color="blue" style={{ textTransform: "none", maxWidth: 120 }}>
                  {interpolate(t.list.cell.truncated, { value: keyVal.substring(0, 8) })}
                </Badge>
              </Tooltip>
            );
          }
          
          return (
            <Badge variant="light" size="sm" color="blue" style={{ textTransform: "none" }}>
              {keyVal}
            </Badge>
          );
        }
        
        return (
          <Text size="sm" truncate="end">
            {typeof value === "object" ? JSON.stringify(value) : String(value) /* NOSONAR: object branch is guarded above; Sonar doesn't narrow the ternary's else branch */}
          </Text>
        );
      }

      // ---------- Default: let VTable handle it ----------
      return null;
    },
    [permittedFields, choicesByField, t, formatDate, formatDateTime, formatNumber],
  );

  const renderHeaderAppend = useCallback(() => {
    if (!enableAddField || hiddenFields.length === 0) return null;
    return (
      <Menu position="bottom-end" withArrow shadow="md" closeOnItemClick>
        <Menu.Target>
          <ActionIcon variant="subtle" size="sm" title={t.list.addField.label}>
            <IconPlus size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>{t.list.addField.label}</Menu.Label>
          {hiddenFields.map((f) => (
            <Menu.Item key={f.field} onClick={() => addField(f.field)}>
              {f.meta?.note ||
                f.field
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (l) => l.toUpperCase())}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    );
  }, [enableAddField, hiddenFields, addField, t]);

  // =========================================================================
  // Filter panel handler
  // =========================================================================
  const handleFilterChange = useCallback(
    (newFilter: Record<string, unknown> | null) => {
      setInternalFilter(newFilter);
      onFilterChange?.(newFilter);
    },
    [onFilterChange],
  );

  const handleClearFilter = useCallback(() => {
    setInternalFilter(null);
    onFilterChange?.(null);
    setFilterPanelOpen(false);
  }, [onFilterChange]);

  // =========================================================================
  // Delete handlers
  // =========================================================================
  const handleDeleteRequest = useCallback(
    (ids: (string | number)[]) => {
      if (ids.length === 0) return;
      setDeletingIds(ids);
      setDeleteConfirmOpen(true);
    },
    [],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (deletingIds.length === 0) return;

    setDeleteLoading(true);
    try {
      const itemsService = new ItemsService(collection);
      await itemsService.deleteMany(deletingIds, primaryKeyField);
      setDeleteConfirmOpen(false);
      setDeletingIds([]);
      setSelectedItems([]);
      onDeleteSuccess?.(deletingIds);
      // The rows just changed under the pinned total, so drop it — the refetch
      // below re-establishes whichever total the server can now prove.
      exactTotalRef.current = null;
      // Refresh list and counts (loadItems also updates filterCount via meta.total)
      loadItems();
      getTotalCount();
    } catch (err) {
      console.error("Error deleting items:", err);
      setError(err instanceof Error ? err.message : t.list.errors.deleteFailed);
      setDeleteConfirmOpen(false);
    } finally {
      setDeleteLoading(false);
    }
  }, [deletingIds, collection, primaryKeyField, loadItems, getTotalCount, onDeleteSuccess, t]);

  // Manual refresh is the user saying "re-sync with the server" — which
  // includes rows other people added or removed since the pinned total was
  // proven, so the pin goes first. The collection's total (the "filtered
  // from N" in the footer) is fetched again too; it went stale otherwise.
  const handleRefresh = useCallback(() => {
    exactTotalRef.current = null;
    loadItems();
    getTotalCount();
  }, [loadItems, getTotalCount]);

  const handleDeleteCancel = useCallback(() => {
    setDeleteConfirmOpen(false);
    setDeletingIds([]);
  }, []);

  // =========================================================================
  // Item count display (mirrors DaaS "X-Y of Z items (N filtered)")
  // =========================================================================
  // Mirrors DaaS formatItemsCountPaginated:
  //   currentItems = filterCount (filtered result set)
  //   totalItems   = totalCount  (all records in collection)
  //   isFiltered   = true when a user filter/search narrows the set
  const isFiltered = useMemo(() => {
    return (
      search.trim().length > 0 ||
      (filter && Object.keys(filter).length > 0) ||
      (internalFilter && Object.keys(internalFilter).length > 0) ||
      (archiveField && archiveFilterMode !== "all")
    );
  }, [search, filter, internalFilter, archiveField, archiveFilterMode]);

  const itemCountDisplay = useMemo(() => {
    const strings = t.list.itemCount;
    if (loading) return strings.loading;
    if (filterCount === 0) return strings.none;
    const from = Math.min((page - 1) * limit + 1, filterCount);
    const to = Math.min(page * limit, filterCount);
    // `{count}` (the filtered count) drives the plural form and is formatted
    // by formatCount; the other numbers are pre-formatted the same way.
    const values = {
      from: formatNumber(from),
      to: formatNumber(to),
      total: formatNumber(totalCount),
    };
    // When filtered and result set is smaller than total, show both
    if (isFiltered && filterCount < totalCount) {
      if (filterCount <= limit) {
        return formatCount(filterCount, strings.filteredSinglePage, values);
      }
      return formatCount(filterCount, strings.filteredRange, values);
    }
    // Single page — just show count
    if (filterCount <= limit) {
      return formatCount(filterCount, strings.singlePage);
    }
    return formatCount(filterCount, strings.range, values);
  }, [loading, totalCount, filterCount, page, limit, isFiltered, t, formatCount, formatNumber]);

  // =========================================================================
  // Render
  // =========================================================================
  return (
    <Stack gap={0} className="collection-list" data-testid="collection-list">
      {/* ── Action Toolbar ── */}
      <CollectionListToolbar
        enableSearch={enableSearch}
        search={search}
        onSearchChange={setSearch}
        enableFilter={enableFilter}
        filterPanelOpen={filterPanelOpen}
        activeFilterCount={activeFilterCount}
        onToggleFilterPanel={() => setFilterPanelOpen((v) => !v)}
        archiveField={archiveField}
        archiveFilterMode={archiveFilterMode}
        onArchiveFilterChange={setArchiveFilterMode}
        onRefresh={handleRefresh}
        enableSelection={enableSelection}
        selectedIds={selectedIds}
        selectedRows={selectedItems as Record<string, unknown>[]}
        enableDelete={enableDelete}
        deleteAllowed={deleteAllowed}
        createAllowed={createAllowed}
        updateAllowed={updateAllowed}
        bulkActions={bulkActions}
        onDeleteRequest={handleDeleteRequest}
        onClearSelection={() => setSelectedItems([])}
        enableCreate={enableCreate}
        onCreate={onCreate}
        translations={translations}
      />

      {/* ── Inline Filter Panel (collapsible) ── */}
      {enableFilter && (
        <Collapse in={filterPanelOpen}>
          <div className="collection-list-filter-panel" data-testid="collection-list-filter-panel">
            <Group justify="space-between" mb="xs">
              <Text size="sm" fw={600}>{t.list.filterPanel.title}</Text>
              {activeFilterCount > 0 && (
                <Button
                  variant="subtle"
                  size="compact-xs"
                  leftSection={<IconFilterOff size={14} />}
                  onClick={handleClearFilter}
                  data-testid="collection-list-clear-filters"
                >
                  {t.list.filterPanel.clearAll}
                </Button>
              )}
            </Group>
            <FilterPanel
              fields={permittedFields}
              value={internalFilter}
              onChange={handleFilterChange}
              mode="inline"
              translations={translations}
            />
          </div>
        </Collapse>
      )}

      {/* Error Alert */}
      {error && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="red"
          data-testid="collection-list-error"
          mt="xs"
        >
          {error}
        </Alert>
      )}

      {permissionsFailed && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          color="red"
          data-testid="collection-list-permissions-error"
          mt="xs"
        >
          <Group justify="space-between" gap="sm">
            <Text size="sm">{t.list.errors.permissionsLoadFailed}</Text>
            <Button
              size="xs"
              variant="light"
              color="red"
              onClick={retryPermissions}
              loading={retryingPermissions}
              data-testid="collection-list-permissions-retry"
            >
              {common.retry}
            </Button>
          </Group>
        </Alert>
      )}

      {/* ── Bottom Pagination (above VTable for visibility) ── */}

      {/* ── VTable ── */}
      <VTable
        headers={headers}
        items={items}
        itemKey={primaryKeyField}
        sort={sort}
        mustSort={false}
        showSelect={enableSelection ? "multiple" : "none"}
        showResize={enableResize}
        allowHeaderReorder={enableReorder}
        // The selection holds row objects, not keys (no `selectionUseKeys`):
        // bulk actions receive them as `selectedRows`, including a row
        // selected before a page, search or filter change replaced `items`.
        // VTable matches them to the rows on screen by `itemKey`.
        value={selectedItems}
        fixedHeader
        loading={loading}
        loadingText={t.list.table.loading}
        noItemsText={isFiltered ? t.list.table.noResultsFiltered : t.list.table.noItems}
        rowHeight={rowHeight}
        clickable={!!onItemClick}
        renderCell={fieldTypeRenderCell}
        renderHeaderContextMenu={
          enableHeaderMenu ? renderHeaderContextMenu : undefined
        }
        renderHeaderAppend={enableAddField ? renderHeaderAppend : undefined}
        renderFooter={() => (
          <CollectionListFooter
            itemCountDisplay={itemCountDisplay}
            limit={limit}
            onLimitChange={(val) => { setLimit(val); setPage(1); }}
            page={page}
            onPageChange={setPage}
            totalPages={totalPages}
            translations={translations}
          />
        )}
        onUpdate={setSelectedItems}
        onSortChange={handleSortChange}
        onHeadersChange={handleHeadersChange}
        onRowClick={
          onItemClick
            ? ({ item }) =>
                onItemClick(
                  item as AnyItem,
                  (item as AnyItem)[primaryKeyField] as string | number,
                )
            : undefined
        }
        data-testid="collection-list-table"
      />

      {/* Delete confirmation modal */}
      <DeleteConfirmModal
        opened={deleteConfirmOpen}
        count={deletingIds.length}
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
        translations={translations}
      />
    </Stack>
  );
};

export default CollectionList;
