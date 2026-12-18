/**
 * Buildpad Services
 *
 * Re-exports all service classes.
 * This file is copied to your project and can be customized.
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
  ItemsService,
  createItemsService,
} from "./items";
export {
  PermissionsService,
  createPermissionsService,
  type CollectionAccess,
  type CollectionActionAccess,
  type FieldPermissions,
} from "./permissions";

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

export {
  ModuleAccessKeysService,
  createModuleAccessKeysService,
  buildModuleAccessTree,
  leafModuleAccessKeys,
  MODULE_ACCESS_KEYS_COLLECTION,
  type ModuleAccessKeyInput,
} from "./module-access-keys";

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
  RelationalUIProvider,
  mergeRelationalUI,
  missingRelationalUI,
  useRelationalUI,
  type RelationalBulkAction,
  type RelationalCollectionFormProps,
  type RelationalCollectionListProps,
  type RelationalFormRendererProps,
  type RelationalUIComponents,
  type RelationalUIProviderProps,
  type RelationalUISlot,
} from "./relational-ui-context";
