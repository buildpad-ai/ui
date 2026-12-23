/**
 * @buildpad/services
 *
 * Shared service classes for Buildpad projects.
 * DaaS-compatible CRUD services for items, fields, collections.
 * Authentication follows DaaS architecture with multiple auth methods.
 */

export { apiRequest, ApiRequestError, NO_PROVIDER_HINT, type ApiRequestOptions } from "./api-request";
export {
  exportCollection,
  downloadExport,
  type ExportFormat,
  type ExportRequest,
  type ExportedFile,
} from "./export";
export {
  configTransfer,
  importRequestFromExport,
  localObjectConflicts,
  idMapEntryFor,
  type ConfigIdMapEntry,
  type ConfigIdMapProposal,
  type LocalObjectConflict,
  type ConfigTransferClient,
  type ConfigRevision,
  type ConfigRevisionSummary,
  type ImportedConfigRevision,
  type ConfigPlan,
  type ConfigPlanEntry,
  type ConfigImportRun,
  type ConfigImportState,
  type ConfigRunOptions,
} from "./config-transfer";
export {
  CollectionsService,
  createCollectionsService,
  FORM_BUILDER_COLLECTION_PREFIX,
  normalizeCollectionName,
  fullBaselineFields,
} from "./collections";
export { FieldsService, createFieldsService } from "./fields";
export {
  ensureFormCollections,
  type EnsureFormCollectionsOptions,
  type EnsureFormCollectionsResult,
} from "./form-collections";
export {
  ItemsService,
  createItemsService,
  type ItemsQuery,
  type ItemsResponse,
  type ItemVersionOptions,
} from "./items";
export {
  PermissionsService,
  createPermissionsService,
  type CollectionAccess,
  type CollectionActionAccess,
  type FieldPermissions,
} from "./permissions";
export {
  ModuleAccessKeysService,
  createModuleAccessKeysService,
  buildModuleAccessTree,
  leafModuleAccessKeys,
  MODULE_ACCESS_KEYS_COLLECTION,
  type ModuleAccessKeyInput,
} from "./module-access-keys";

// DaaS Context Provider — browser calls DaaS directly, no Next.js proxy needed.
// CORS is handled on the DaaS side via CORS_ORIGINS env variable.
export {
  DaaSProvider,
  buildApiUrl,
  getApiHeaders,
  getApiHeadersAsync,
  BUILDPAD_CLIENT_HEADER,
  buildpadClientValue,
  shouldSendClientHeader,
  getGlobalDaaSConfig,
  setGlobalDaaSConfig,
  useDaaSContext,
  useDaaSContextOptional,
  useIsDaaSReady,
  useIsDirectDaaSMode,
  type DaaSConfig,
  type DaaSContextValue,
  type DaaSProviderProps,
  type DaaSUser,
} from "./daas-context";

// Auth module - server-side authentication and authorization utilities
export {
  AuthenticationError,
  FILTER_OPERATORS,
  PermissionError,
  UnsupportedPermissionFilterError,
  applyFieldOperators,
  applyFilter,
  assertPermissionFilterSupported,
  // Filter utilities
  applyFilterToQuery,
  // Session management
  configureAuth,
  createAuthenticatedClient,
  // Permission enforcement
  enforcePermission,
  filterFields,
  filterFieldsArray,
  filterResponseFields,
  getAccessibleFields,
  getAccountability,
  getCurrentUser,
  getPermissionFilters,
  getUserPermissions,
  getUserProfile,
  getUserRole,
  isAdmin,
  isAuthenticationError,
  isFieldAccessible,
  isUnsupportedPermissionFilterError,
  resolveFilterDynamicValues,
  validateFieldsAccess,
  type AccountabilityInfo,
  type AuthClientConfig,
  type AuthenticatedClient,
  type DynamicVariableContext,
  type FilterObject,
  type FilterQueryOptions,
  type PermissionCheck,
  type PermissionDetails,
  type QueryBuilder,
  type UnsupportedPermissionFilterReason,
} from "./auth";

// Component i18n provider — locale, dictionary and formatting for every
// Buildpad component. Holds no auth state, so it belongs in the ROOT layout.
export {
  BuildpadI18nProvider,
  BUILDPAD_I18N_DEFAULT_TIMEZONE,
  useBuildpadI18n,
  useBuildpadI18nOptional,
  useBuildpadTranslations,
  type BuildpadI18nContextValue,
  type BuildpadI18nProviderProps,
  type DateInput,
} from "./buildpad-i18n-context";

// Relational UI context — the CollectionForm / CollectionList / VForm the
// relational interfaces render in their dialogs. Components import it by its
// deep path (`@buildpad/services/relational-ui-context`); it is re-exported
// here for app code.
export {
  RELATIONAL_UI_SLOTS,
  ItemSaveHostProvider,
  RelationalUIProvider,
  mergeRelationalUI,
  missingRelationalUI,
  useRelationalUI,
  useSavedByItemHost,
  type ItemSaveHost,
  type ItemSaveHostProviderProps,
  type RelationalBulkAction,
  type RelationalCollectionFormProps,
  type RelationalCollectionListProps,
  type RelationalFormRendererProps,
  type RelationalUIComponents,
  type RelationalUIProviderProps,
  type RelationalUISlot,
} from "./relational-ui-context";
