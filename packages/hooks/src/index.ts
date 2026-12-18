/**
 * @buildpad/hooks
 * 
 * Shared React hooks for Buildpad projects.
 * DaaS-compatible relation hooks for M2M, M2O, O2M relationships.
 * Authentication and permission hooks following DaaS architecture.
 */

// Authentication & Authorization hooks (DaaS-compatible)
export {
  useAuth,
  type AuthUser,
  type AuthState,
  type AuthMethods,
  type UseAuthOptions,
  type UseAuthReturn,
} from './useAuth';
export {
  usePermissions,
  useModuleAccess,
  useModuleAccessMap,
  type PermissionAction,
  type PermissionDetails,
  type CollectionPermissions,
  type UserPermissions,
  type PermissionsState,
  type PermissionsMethods,
  type UsePermissionsOptions,
  type UsePermissionsReturn,
} from './usePermissions';
export { useModuleAccessKeys } from './useModuleAccessKeys';
export {
  useDaaSContext,
  useIsDaaSReady,
  useIsDirectDaaSMode,
  DaaSProvider,
  type DaaSConfig,
  type DaaSContextValue,
  type DaaSProviderProps,
  type DaaSUser,
} from './useDaaSContext';

// Relation hooks
export { useRelationM2M, type M2MRelationInfo } from './useRelationM2M';
export { useRelationM2MItems, type M2MItem, type M2MQueryParams } from './useRelationM2MItems';
export { useRelationM2O, useRelationM2OItem, type M2ORelationInfo, type M2OItem } from './useRelationM2O';
export { useRelationO2M, useRelationO2MItems, type O2MRelationInfo, type O2MItem, type O2MQueryParams } from './useRelationO2M';
export { 
    useRelationM2A, 
    useRelationM2AItems, 
    type M2ARelationInfo, 
    type M2AItem, 
    type M2AQueryParams,
    type ChangesItem,
} from './useRelationM2A';
export {
    useRelationPermissionsM2A,
    type RelationPermissionsM2A,
    type PerCollectionPermission,
} from './useRelationPermissionsM2A';
export {
    useRelationMultipleM2M,
    type M2MDisplayItem,
    type M2MChangesItem,
    type M2MMultipleQueryParams,
} from './useRelationMultipleM2M';
export {
    useRelationPermissionsM2M,
    type RelationPermissionsM2M,
} from './useRelationPermissionsM2M';
export {
    useRelationPermissionsM2O,
    type RelationPermissionsM2O,
} from './useRelationPermissionsM2O';

// File hooks
export {
    useFiles,
    type FileUpload,
    type FileUploadOptions,
    type DaaSFile
} from './useFiles';
export {
    useFolders,
    type Folder,
    type FetchFoldersParams
} from './useFolders';

// Selection & Preset hooks
export { 
    useSelection, 
    type UseSelectionOptions, 
    type UseSelectionReturn 
} from './useSelection';
export { 
    usePreset, 
    type UsePresetOptions, 
    type UsePresetReturn,
    type Filter,
    type Query
} from './usePreset';

// Navigation guard hooks (DaaS-style)
export { 
    useEditsGuard, 
    useHasEdits,
    type UseEditsGuardOptions, 
    type UseEditsGuardReturn 
} from './useEditsGuard';

// Clipboard and Storage hooks (DaaS-style)
export {
    useClipboard,
    type UseClipboardOptions,
    type UseClipboardReturn
} from './useClipboard';
export {
    useLocalStorage,
    type LocalStorageValue,
    type UseLocalStorageOptions,
    type UseLocalStorageReturn
} from './useLocalStorage';

// Versioning hooks (DaaS workflow + content versioning)
export {
    useVersions,
    type ContentVersion,
    type UseVersionsOptions,
    type UseVersionsReturn
} from './useVersions';
export {
    useWorkflowAssignment,
    type WorkflowAssignment,
    type UseWorkflowAssignmentReturn
} from './useWorkflowAssignment';
export {
    useWorkflowVersioning,
    type WorkflowState,
    type WorkflowInstance,
    type UseWorkflowVersioningOptions,
    type UseWorkflowVersioningProps,
    type UseWorkflowVersioningReturn
} from './useWorkflowVersioning';

// Field metadata hook
export {
    useFieldMetadata,
    type FieldMetadataEntry,
    type UseFieldMetadataOptions,
    type UseFieldMetadataReturn,
} from './useFieldMetadata';

// Form definitions hook (Dynamic Form Builder)
export {
    useFormDefinitions,
    DEFAULT_FORMS_COLLECTION,
    type ListFormDefinitionsParams,
    type ResolveScreenParams,
    type UseFormDefinitionsOptions,
    type UseFormDefinitionsReturn,
} from './useFormDefinitions';

// Published form versions + submission drafts (Dynamic Form Builder)
export {
    useFormVersions,
    FormPublishRefusedError,
    applyStatePermissionPlan,
    applyPermissionSet,
    readPermissionSet,
    formPermissionSetKey,
    syncFileLimits,
    rowToFormVersion,
    type ApplyPermissionSetBody,
    type ApplyPermissionSetResult,
    type PublishWarning,
    type PublishFormParams,
    type PublishFormResult,
    type UseFormVersionsOptions,
    type UseFormVersionsReturn,
} from './useFormVersions';
export {
    useFormSubmissionDrafts,
    type UseFormSubmissionDraftsReturn,
} from './useFormSubmissionDrafts';

// Form integrations: searchable fields, structured search, form actions,
// related forms, config collections (Dynamic Form Builder, SG Enable batch 2)
export {
    useSearchableFields,
    listSearchableFields,
    createSearchableField,
    retireSearchableField,
    rowToSearchableField,
    SearchableFieldRefusedError,
    type SearchableFieldsOptions,
    type UseSearchableFieldsOptions,
    type UseSearchableFieldsReturn,
} from './useSearchableFields';
export {
    useSubmissionSearch,
    searchItems,
    type UseSubmissionSearchReturn,
} from './useSubmissionSearch';
export {
    useFormAction,
    callFormAction,
    FormActionError,
    fetchFormActionServices,
    fetchFormActionServiceOptions,
    toFormActionServiceOption,
    type FormActionServiceOption,
    useFormActionServices,
    type UseFormActionReturn,
} from './useFormAction';
export {
    useRelatedForms,
    type UseRelatedFormsOptions,
    type UseRelatedFormsReturn,
} from './useRelatedForms';
export {
    markConfigCollections,
    type MarkConfigCollectionResult,
} from './configCollections';

// API helpers
export { api, daasAPI, createDaaSAPI, type DaaSAPIConfig, type QueryParams } from './api';

// Re-export types for convenience
export type { Relation, RelationMeta, RelationSchema, RelationCollectionMeta, RelationFieldInfo } from '@buildpad/types';

// Collection navigation hooks
export {
    useCollections,
    type CollectionTreeNode,
    type UseCollectionsOptions,
    type UseCollectionsReturn
} from './useCollections';

// Users / Roles / Policies / Access hooks (DaaS RBAC administration)
export {
    useUsers,
    type FetchUsersParams,
    type UsersListResult,
} from './useUsers';
export {
    useRoles,
    type FetchRolesParams,
    type RolesListResult,
} from './useRoles';
export {
    usePolicies,
    type FetchPoliciesParams,
    type PoliciesListResult,
} from './usePolicies';
export {
    useAccess,
    type FetchAccessParams,
} from './useAccess';
export { parseDaaSError } from './parseDaaSError';
export {
    DaaSRequestError,
    toDaaSRequestError,
    missingWhenIdIsMalformed,
    readDaaSRecord,
    buildDaaSListQuery,
    readDaaSListResponse,
    useDaaSRequest,
    type DaaSErrorKind,
    type DaaSListPage,
    type DaaSRequestState,
} from './daasRequest';

// Workflow administration hooks (definitions, assignments, instances + history).
// Their row types live in @buildpad/types (`Workflow…Record`, `WorkflowJson…`);
// the `WorkflowAssignment` / `WorkflowState` / `WorkflowInstance` types above
// belong to the two versioning hooks and are narrower shapes.
export { useWorkflowDefinitions } from './useWorkflowDefinitions';
export { useWorkflowAssignments } from './useWorkflowAssignments';
export { useWorkflowInstances } from './useWorkflowInstances';
export { useWorkflowCalendars, DEFAULT_WORKFLOW_CALENDAR_KEY } from './useWorkflowCalendars';

// Cron administration hooks (jobs + their runs). Their row types live in
// @buildpad/types (`CronJobRecord`, `CronRunRecord`).
export { useCronJobs } from './useCronJobs';
export { useCronRuns } from './useCronRuns';

// Utility functions
export { apiRequest, isValidPrimaryKey } from './utils';
export {
  readUrlIntParam,
  readUrlParam,
  registerUrlStateWriter,
  URL_STATE_EVENT,
  urlStateEventSearch,
  useHydrated,
  useUrlListParams,
  type UseUrlListParamsOptions,
} from './useUrlListParams';

// Component i18n (locale, dictionary, formatters) — see @buildpad/services
export {
  BuildpadI18nProvider,
  BUILDPAD_I18N_DEFAULT_TIMEZONE,
  useBuildpadI18n,
  useBuildpadI18nOptional,
  useBuildpadTranslations,
  type BuildpadI18nContextValue,
  type BuildpadI18nProviderProps,
  type DateInput,
} from './useBuildpadI18n';
export {
    useExport,
    exportCollection,
    downloadExport,
    type ExportFormat,
    type ExportRequest,
    type ExportedFile,
    type UseExportReturn,
} from './useExport';
export {
    useConfigTransfer,
    importRequestFromExport,
    type ConfigRevision,
    type ConfigRevisionSummary,
    type ImportedConfigRevision,
    type ConfigPlan,
    type ConfigPlanEntry,
    type ConfigImportRun,
    type ConfigImportState,
    type ConfigRunOptions,
    type UseConfigTransferReturn,
} from './useConfigTransfer';
