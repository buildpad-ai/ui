/**
 * @buildpad/ui-forms
 *
 * Dynamic Form Builder for Buildpad projects — a design-time authoring layer
 * (FormBuilder, FieldPalette, ConditionsEditor, …) plus a runtime renderer
 * (DynamicForm, FormPreview) on top of the existing schema-driven form runtime
 * (`CollectionForm` → `VForm`). Definitions are stored as items in an ordinary,
 * consumer-owned collection and merged onto the live schema at render time via
 * `buildFieldsFromDefinition` — the schema is never mutated.
 *
 * This entry re-exports the shared runtime building blocks plus the builder and
 * renderer components so consumers have a single import surface for the feature.
 */

// ---- Runtime renderer + preview ----
export { DynamicForm } from './DynamicForm';
export type { DynamicFormProps } from './DynamicForm';

export { FormPreview } from './FormPreview';
export type { FormPreviewProps } from './FormPreview';

export { FormPrintView } from './FormPrintView';
export type { FormPrintViewProps } from './FormPrintView';

// ---- Published versions + permission by workflow state ----
export { FormVersionsPanel } from './FormVersionsPanel';
export type { FormVersionsPanelProps } from './FormVersionsPanel';

export { StatePermissionsEditor, setStateCell, setStateCellScope } from './StatePermissionsEditor';
export type { StatePermissionsEditorProps } from './StatePermissionsEditor';

// ---- Builder ----
export { FormBuilder } from './FormBuilder';
export type { FormBuilderProps } from './FormBuilder';

export { FieldPalette, PALETTE_ID_PREFIX, NEWFIELD_ID_PREFIX } from './FieldPalette';
export type { FieldPaletteProps } from './FieldPalette';

export { AddFieldModal } from './AddFieldModal';
export type { AddFieldModalProps, AddFieldResult } from './AddFieldModal';

export { NameFieldModal } from './NameFieldModal';
export type { NameFieldModalProps } from './NameFieldModal';

export {
  ChoicesInput,
  parseChoices,
  choicesToRaw,
} from './ChoicesInput';
export type { ChoicesInputProps, Choice } from './ChoicesInput';

export { BuilderCanvas } from './BuilderCanvas';
export type { BuilderCanvasProps } from './BuilderCanvas';

export {
  BuilderSection,
  SECTION_ID_PREFIX,
  SECTION_BODY_ID_PREFIX,
} from './BuilderSection';
export type { BuilderSectionProps } from './BuilderSection';

export { BuilderFieldRow } from './BuilderFieldRow';
export type { BuilderFieldRowProps } from './BuilderFieldRow';

export { FieldSettingsPanel } from './FieldSettingsPanel';
export type { FieldSettingsPanelProps } from './FieldSettingsPanel';

export { ConditionsEditor } from './ConditionsEditor';
export type { ConditionsEditorProps } from './ConditionsEditor';

export { FormsEmptyState } from './FormsEmptyState';
export type { FormsEmptyStateProps } from './FormsEmptyState';

// Overlay merge (the runtime step that drives the existing form renderer)
export { buildFieldsFromDefinition } from '@buildpad/utils';

// Definitions data hook
export {
  useFormDefinitions,
  DEFAULT_FORMS_COLLECTION,
  type ListFormDefinitionsParams,
  type ResolveScreenParams,
  type UseFormDefinitionsOptions,
  type UseFormDefinitionsReturn,
} from '@buildpad/hooks';

// Versions / drafts data hooks + pure helpers
export {
  useFormVersions,
  useFormSubmissionDrafts,
  FormPublishRefusedError,
  type PublishFormParams,
  type PublishFormResult,
  type UseFormVersionsOptions,
  type UseFormVersionsReturn,
  type UseFormSubmissionDraftsReturn,
} from '@buildpad/hooks';
export {
  checkPublishable,
  pickCurrentVersion,
  planStatePermissions,
  buildSubmissionStamp,
  DEFAULT_FORM_VERSIONS_COLLECTION,
  DEFAULT_FORM_DRAFTS_COLLECTION,
  DEFAULT_FORM_STAMP_FIELDS,
  type PublishProblem,
  type StatePermissionPlan,
  createFormElement,
  isDisplayElement,
  validateRepeaterRows,
  FORM_ELEMENT_KINDS,
} from '@buildpad/utils';

// Form elements settings + per-item rights (submission view)
export { FormElementSettings, type FormElementSettingsProps } from './FormElementSettings';
export {
  rightsFromAccess,
  applyItemRights,
  dataFieldsOf,
  fetchItemRights,
  fetchItemRightsShared,
  sharedRequest,
  rightsFromEngine,
  isMissingRightsEndpoint,
  type EngineItemRights,
} from './item-rights';

// Form submissions list (/forms/[id]/submissions)
export {
  buildSubmissionListConfig,
  SUBMISSION_FORM_FIELD_COLUMNS,
  SUBMISSION_DATE_FIELDS,
  SUBMISSION_USER_FIELDS,
  type SubmissionListConfig,
} from './form-submissions';

// ---- Integrations (SG Enable batch 2): searchable fields, submission search,
// parent link / related forms, API integration groups ----
export { SearchableFieldsPaletteGroup } from './SearchableFieldsPaletteGroup';
export type { SearchableFieldsPaletteGroupProps } from './SearchableFieldsPaletteGroup';
export { SearchableFieldsManager } from './SearchableFieldsManager';
export type { SearchableFieldsManagerProps } from './SearchableFieldsManager';
export { SubmissionSearch, shortReference } from './SubmissionSearch';
export type { SubmissionSearchProps } from './SubmissionSearch';
export { RelatedForms } from './RelatedForms';
export type { RelatedFormsProps } from './RelatedForms';
export { ParentLinkSettings } from './ParentLinkSettings';
export type { ParentLinkSettingsProps } from './ParentLinkSettings';
export { ApiGroupsEditor } from './ApiGroupsEditor';
export type { ApiGroupsEditorProps } from './ApiGroupsEditor';
export { ApiIntegrationGroup } from './ApiIntegrationGroup';
export type { ApiIntegrationGroupProps } from './ApiIntegrationGroup';
export { FormIntegrationsPanel } from './FormIntegrationsPanel';
export type { FormIntegrationsPanelProps } from './FormIntegrationsPanel';
export {
  useSearchableFields,
  createSearchableField,
  retireSearchableField,
  listSearchableFields,
  SearchableFieldRefusedError,
  useSubmissionSearch,
  searchItems,
  useFormAction,
  callFormAction,
  FormActionError,
  useRelatedForms,
  markConfigCollections,
  type UseSearchableFieldsOptions,
  type UseSearchableFieldsReturn,
  type UseSubmissionSearchReturn,
  type UseFormActionReturn,
  type UseRelatedFormsOptions,
  type UseRelatedFormsReturn,
  type MarkConfigCollectionResult,
} from '@buildpad/hooks';
export {
  DEFAULT_SEARCHABLE_FIELDS_COLLECTION,
  SEARCHABLE_FIELD_TYPES,
  checkSearchableField,
  createSearchableFieldConfig,
  activeSearchableFields,
  buildSearchFilter,
  buildSearchRequest,
  operatorsForType,
  withParentField,
  parentDefaults,
  mergeFormActionResult,
  checkApiGroup,
  FB_CONFIG_COLLECTIONS,
  configCollectionMeta,
  type SearchCondition,
  type SearchOperator,
} from '@buildpad/utils';

// Shared types
// NOTE: `FieldCondition` is intentionally NOT re-exported here — the form runtime
// (`vform`, via `apply-conditions`) is its canonical component-layer re-export.
// Re-exporting it here too collides in the generated `components/ui/index.ts`
// (`export * from './vform'` + `export * from './form-builder'` → TS2308).
// Import it from `@buildpad/types` (or `@/lib/buildpad/types`) when needed.
export type {
  FormDefinition,
  FormSection,
  FormFieldConfig,
  FormVersion,
  FormWorkflowBinding,
  FormStatePermission,
  FormStateAccess,
  FormStampFields,
  FormSubmissionDraft,
  FormElementKind,
  FormItemRights,
  RepeaterChildField,
  RepeaterChildType,
  SearchableField,
  SearchableFieldType,
  SearchableFieldStatus,
  SearchItemsRequest,
  SearchItemsResponse,
  SearchItemsRow,
  FormParentLink,
  FormApiGroup,
  FormActionRequest,
  FormActionResponse,
  ConfigCollectionMeta,
} from '@buildpad/types';
