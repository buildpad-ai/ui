/**
 * `forms` namespace — ui-forms (FormBuilder chrome only — authored form content is data).
 *
 * Keys are grouped by component. Field names, collection names, interface ids
 * and everything the author types stay data; only the builder's own chrome
 * lives here. Keep the defaults and the Indonesian catalog in step — the parity
 * test enforces it.
 */
import type { PluralForms } from '../primitives';
import {
  formIntegrationsDefaults,
  formIntegrationsId,
  type FormIntegrationsTranslations,
} from './forms-integrations';

export interface FormsTranslations {
  /**
   * Display labels of the provisionable-interface catalog
   * (`PROVISIONABLE_INTERFACES` in `@buildpad/utils`). `label` is keyed by the
   * camelCased interface id (`select-multiple-checkbox-tree` →
   * `selectMultipleCheckboxTree`); `group` by the camelCased group name.
   */
  interfaceCatalog: {
    label: {
      input: string;
      inputMultiline: string;
      inputCode: string;
      inputHash: string;
      tags: string;
      inputRichTextHtml: string;
      inputRichTextMd: string;
      inputBlockEditor: string;
      selectDropdown: string;
      selectRadio: string;
      selectMultipleCheckbox: string;
      selectMultipleCheckboxTree: string;
      selectMultipleDropdown: string;
      selectIcon: string;
      selectColor: string;
      boolean: string;
      toggle: string;
      slider: string;
      datetime: string;
      map: string;
    };
    group: {
      text: string;
      richContent: string;
      selection: string;
      numericAndDate: string;
      geospatial: string;
    };
  };
  /** field-name.ts — validation messages of a new field's column key */
  fieldName: {
    error: {
      required: string;
      invalidPattern: string;
      duplicate: string;
    };
  };
  addFieldModal: {
    title: string;
    label: { label: string; placeholder: string };
    fieldKey: { label: string; description: string; placeholder: string };
    type: { label: string };
    /** Labels of the scalar field types the builder can provision */
    typeOptions: {
      string: string;
      text: string;
      integer: string;
      bigInteger: string;
      float: string;
      decimal: string;
      boolean: string;
      date: string;
      time: string;
      dateTime: string;
      json: string;
      csv: string;
    };
    interface: {
      label: string;
      description: string;
      /** "Auto ({interface})" — `{interface}` is the renderer interface id */
      autoOption: string;
    };
    storage: {
      title: string;
      column: string;
      extras: string;
      columnHint: string;
      extrasHint: string;
      noSchemaRights: string;
      fullNoRights: string;
      fullHint: string;
    };
    required: { label: string };
    index: { label: string; description: string };
    error: { createFailed: string };
    cancel: string;
    submitColumn: string;
    submitExtras: string;
  };
  builderCanvas: {
    emptyState: string;
    addSection: string;
  };
  builderFieldRow: {
    /** aria-label of the drag handle */
    dragHandle: string;
    /** tooltip + aria-label of the remove action */
    remove: string;
    hiddenTooltip: string;
    badge: {
      missing: string;
      extra: string;
      required: string;
      /** "{count} cond" — plural */
      conditions: PluralForms;
      width: { half: string; full: string };
    };
  };
  builderSection: {
    dragHandle: string;
    titlePlaceholder: string;
    remove: string;
    emptyState: string;
  };
  choicesInput: {
    label: string;
    description: string;
    /** Multi-line example, one choice per line */
    placeholder: string;
  };
  conditionsEditor: {
    /** "Condition {number}" — default name of a new condition */
    defaultName: string;
    title: string;
    add: string;
    emptyState: string;
    precedenceHint: string;
    name: { label: string; placeholder: string };
    remove: string;
    when: string;
    then: string;
    overrides: { hidden: string; required: string; readonly: string };
  };
  dynamicForm: {
    error: { title: string; loadFailed: string; notFound: string };
  };
  fieldPalette: {
    title: string;
    searchPlaceholder: string;
    catalog: { title: string; noMatch: string };
    addExtraField: string;
    existing: {
      title: string;
      emptyWithCatalog: string;
      allPlaced: string;
      noMatch: string;
    };
  };
  fieldSettingsPanel: {
    /** "{field} · {type}" — column key and type badge */
    fieldBadge: string;
    newColumnLocked: string;
    newLabel: { label: string; description: string };
    width: { title: string; half: string; full: string };
    overrides: { required: string; readonly: string; hidden: string };
    noteOverride: { label: string; description: string };
    /** Validation rule of a plain column field (FB-09), versioned with the form */
    rule: {
      title: string;
      description: string;
      type: { label: string; none: string; regex: string; gte: string; lte: string };
      value: string;
      message: { label: string; description: string };
      invalidRegex: string;
    };
    /** File limits of a file / files / image field (FB-04) */
    fileLimits: {
      title: string;
      accept: { label: string; description: string };
      maxSize: { label: string; description: string };
      maxFiles: { label: string; description: string };
      library: { label: string; description: string; all: string; related: string; none: string };
    };
  };
  formBuilder: {
    /** Title of the section created automatically for the first field */
    defaultSectionTitle: string;
    /** "Section {number}" — title of a section added by the author */
    newSectionTitle: string;
    /** Name used when the author saves without entering one */
    untitledForm: string;
    error: {
      loadDefinitionFailed: string;
      loadSchemaFailed: string;
      saveFailed: string;
      noTargetNoRights: string;
    };
    notify: {
      /** {column} {collection} */
      extrasAdded: { title: string; message: string };
      /** {label} {collection} */
      fieldCreated: { title: string; message: string };
      /** {key} */
      invalidFieldName: { title: string; message: string };
      /** {label} */
      choicesRequired: { title: string; message: string };
      nameRequired: { title: string; message: string };
      /** {collection} {count} — plural; English keeps the original "field(s)" wording */
      collectionCreated: { title: string; message: PluralForms };
      /** {count} {collection} — plural; English keeps the original "field(s)" wording */
      fieldsAdded: { title: string; message: PluralForms };
      /** {name} */
      saved: { title: string; message: string };
      saveFailed: { title: string };
    };
    dragOverlay: { newField: string; section: string };
    /** {collection} */
    noPermission: { title: string; message: string };
    name: { label: string; placeholder: string };
    key: { label: string; description: string; placeholder: string };
    save: string;
    /** "Target collection: {collection}" */
    targetCollection: string;
    /** "{prefix}" is the literal `fb_` collection prefix */
    autoCreateHint: string;
    tabs: { build: string; preview: string };
    settingsEmptyState: string;
  };
  formPreview: {
    emptyState: string;
    offlineHint: string;
    boundHint: string;
  };
  formsEmptyState: {
    title: string;
    /** {collection} */
    intro: string;
    introCanCreate: string;
    introManual: string;
    /** "{field} — …" — `{field}` is the column key rendered as code */
    fields: {
      id: string;
      name: string;
      targetCollection: string;
      key: string;
      definition: string;
    };
    /** "{prefix}" is the literal `daas_` system prefix */
    systemPrefixWarning: string;
    reloadHint: string;
    createCollection: string;
    error: { createFailed: string };
  };
  nameFieldModal: {
    title: string;
    /** "New {interfaceLabel} field" */
    interfaceHint: string;
    columnName: { label: string; description: string; placeholder: string };
    /** "Column: {fieldKey}" */
    derivedKey: string;
    cancel: string;
    submit: string;
  };
  /** Published versions, submission drafts, read-only/print view, permission by state */
  formVersions: {
    publish: string;
    saveDraft: string;
    tabs: { versions: string; permissions: string };
    status: {
      /** {version} */
      draftCurrent: string;
      draftOnly: string;
    };
    publishModal: {
      /** {version} */
      title: string;
      effectiveDate: { label: string; description: string };
      note: { label: string; placeholder: string };
      cancel: string;
      confirm: string;
    };
    notify: {
      /** {version} {name} */
      published: { title: string; message: string };
      publishFailed: { title: string };
      /** {count} */
      permissionConflicts: { title: string; message: string };
      /** The backend has no atomic permission-set endpoint: rules were written one call at a time */
      nonAtomicPublish: { title: string; message: string };
      /** Removing rules made by an older publish failed after the atomic publish */
      legacyCleanupFailed: { title: string; message: string };
      /** {fields} */
      fileLimitsSyncFailed: { title: string; message: string };
      draftSaved: { title: string; message: string };
      draftSaveFailed: { title: string };
      /** The saved draft could not be read (shown on the form) */
      draftLoadFailed: { title: string };
      /** The draft could not be removed after the submission */
      draftRemoveFailed: { title: string };
    };
    /** {time} — small indicator next to Save draft */
    draftSavedAt: string;
    /** Notice at the top of a form filled from the user's saved draft (FB-06) */
    draftRestored: string;
    problems: {
      /** {field} */
      missing: string;
      /** {field} {expected} {actual} */
      typeChanged: string;
    };
    versionsPanel: {
      empty: string;
      saveFirst: string;
      loadFailed: string;
      column: { version: string; effective: string; publishedBy: string; note: string };
      current: string;
      scheduled: string;
      view: string;
    };
    permissionsEditor: {
      intro: string;
      workflow: { label: string; placeholder: string; none: string };
      statusField: { label: string; description: string };
      policies: { label: string; description: string; placeholder: string; showAll: string };
      /** Admin / platform policy column: rules are not generated */
      systemPolicy: { cell: string; notice: string };
      /** Saved cells for states the workflow no longer has */
      orphaned: { notice: string; remove: string };
      /** Per-policy editable fields */
      editableFields: { label: string; placeholder: string; help: string };
      /** Per-policy hidden fields */
      hiddenFields: { label: string; placeholder: string; help: string };
      stateColumn: string;
      none: string;
      view: string;
      edit: string;
      /** Which records a cell covers */
      scope: { label: string; all: string; own: string; team: string; help: string };
      teamField: { label: string; description: string };
      userTeamField: { label: string; description: string };
      /** Shown when a cell is scoped to team but no team column is set */
      teamFieldMissing: string;
      ownFieldMissing: string;
      /** {field} {collection}: the chosen state column is not a column of the collection */
      statusFieldMissing: string;
      /** Disclosure that shows the two team pickers */
      setUpTeam: string;
      /** What the records choice means (not the assignee). */
      scopeHelp: string;
      assignment: {
        /** {collection} {workflow} */
        conflict: string;
        /** {workflow} */
        useAssigned: string;
        /** {collection} */
        missing: string;
        create: string;
        /** {collection} {workflow} */
        created: string;
        /** {collection} */
        adminOnly: string;
        createFailed: string;
      };
      noStates: string;
      loadFailed: string;
    };
    readOnly: {
      /** {version} */
      shownOnVersion: string;
      /** {version} {current} */
      shownOnOlderVersion: string;
      draftDefinition: string;
      print: string;
    };
  };
  /** Submissions list of a form (`/forms/[id]/submissions`) and links to it. */
  submissions: {
    title: string;
    /** {form} {collection} */
    subtitle: string;
    button: string;
    record: string;
    submittedAt: string;
    submittedBy: string;
    /** {collection} */
    allRows: string;
    instances: string;
    /** {collection} */
    collectionSubmissions: string;
    loadFailed: string;
  };
  formElements: {
    /** Palette group heading */
    title: string;
    kinds: { decimal: string; email: string; phone: string; repeater: string; instruction: string; divider: string };
    /** Badge on a placed element in the builder */
    badge: { decimal: string; email: string; phone: string; repeater: string; instruction: string; divider: string };
    /** Default text of a new instruction */
    defaultInstruction: string;
    /** Validation message of a phone field */
    phoneInvalid: string;
    /** Validation message of an email field */
    emailInvalid: string;
    settings: {
      /** Format pattern of a phone field (a regular expression) */
      pattern: { label: string; description: string; e164: string };
      validationMessage: { label: string; description: string };
      instructionText: string;
      dividerTitle: string;
      children: {
        title: string;
        key: string;
        name: string;
        type: string;
        required: string;
        add: string;
        remove: string;
        types: { string: string; text: string; integer: string; decimal: string; boolean: string; date: string };
      };
    };
  };
  itemAccess: {
    /** {version} — shown when the item is editable, on the version it was filled on */
    editableOnVersion: string;
    /** Shown when the user may view but not edit the item in its current state */
    viewOnly: string;
    /** Shown when the user may neither view nor edit the item */
    noAccess: string;
    rightsFailed: string;
  };
  /** Searchable fields, submission search, parent link, API groups. */
  integrations: FormIntegrationsTranslations;
}

export const formsDefaults: FormsTranslations = {
  interfaceCatalog: {
    label: {
      input: 'Text input',
      inputMultiline: 'Multiline text',
      inputCode: 'Code / JSON',
      inputHash: 'Hash (masked)',
      tags: 'Tags',
      inputRichTextHtml: 'Rich text (WYSIWYG)',
      inputRichTextMd: 'Rich text (Markdown)',
      inputBlockEditor: 'Block editor',
      selectDropdown: 'Dropdown (choices)',
      selectRadio: 'Radio (choices)',
      selectMultipleCheckbox: 'Checkboxes (multiple)',
      selectMultipleCheckboxTree: 'Checkboxes (tree)',
      selectMultipleDropdown: 'Multi-select dropdown',
      selectIcon: 'Icon picker',
      selectColor: 'Color picker',
      boolean: 'Checkbox',
      toggle: 'Toggle',
      slider: 'Slider',
      datetime: 'Date / time picker',
      map: 'Map (geometry)',
    },
    group: {
      text: 'Text',
      richContent: 'Rich content',
      selection: 'Selection',
      numericAndDate: 'Numeric & date',
      geospatial: 'Geospatial',
    },
  },
  fieldName: {
    error: {
      required: 'A field name is required',
      invalidPattern: 'Use lowercase letters, numbers and underscores (start with a letter)',
      duplicate: 'A field with this name already exists',
    },
  },
  addFieldModal: {
    title: 'Add a field',
    label: { label: 'Label', placeholder: 'e.g. Steps to reproduce' },
    fieldKey: {
      label: 'Field key',
      description: 'Column / property name (snake_case)',
      placeholder: 'steps_to_reproduce',
    },
    type: { label: 'Type' },
    typeOptions: {
      string: 'Text (short)',
      text: 'Text (long)',
      integer: 'Number (integer)',
      bigInteger: 'Number (big integer)',
      float: 'Number (decimal)',
      decimal: 'Number (fixed decimal)',
      boolean: 'Boolean',
      date: 'Date',
      time: 'Time',
      dateTime: 'Date & time',
      json: 'JSON',
      csv: 'CSV (list of values)',
    },
    interface: {
      label: 'Interface',
      description: 'Only interfaces compatible with the type',
      autoOption: 'Auto ({interface})',
    },
    storage: {
      title: 'Storage',
      column: 'Real column',
      extras: 'Extra (jsonb)',
      columnHint: 'A real, searchable/sortable DaaS column provisioned via the schema API.',
      extrasHint:
        'Stored in the collection’s extras jsonb column — not server-searchable or individually permissioned.',
      noSchemaRights:
        'Real-column provisioning needs DaaS schema rights, which you don’t have — new fields are stored as extras.',
      fullNoRights:
        'This full-storage collection has no extras tail, and adding a real column needs DaaS schema rights you don’t have.',
      fullHint:
        'Full-storage collection — every field is a real, searchable DaaS column (no extras tail).',
    },
    required: { label: 'Required' },
    index: {
      label: 'Index this column',
      description: 'Create a B-tree index — pick this if the field will be filtered or sorted.',
    },
    error: { createFailed: 'Failed to create the field' },
    cancel: 'Cancel',
    submitColumn: 'Create field',
    submitExtras: 'Add extra field',
  },
  builderCanvas: {
    emptyState: 'Add a section, then drag fields from the palette to start building the form.',
    addSection: 'Add section',
  },
  builderFieldRow: {
    dragHandle: 'Drag to reorder',
    remove: 'Remove field',
    hiddenTooltip: 'Hidden by default',
    badge: {
      missing: 'missing',
      extra: 'extra',
      required: 'req',
      conditions: { other: '{count} cond' },
      width: { half: 'half', full: 'full' },
    },
  },
  builderSection: {
    dragHandle: 'Drag to reorder section',
    titlePlaceholder: 'Section title',
    remove: 'Remove section',
    emptyState: 'Drag fields here',
  },
  choicesInput: {
    label: 'Choices',
    description: 'One per line. Use label=value to set a separate value.',
    placeholder: 'Low\nMedium\nHigh',
  },
  conditionsEditor: {
    defaultName: 'Condition {number}',
    title: 'Conditions',
    add: 'Add condition',
    emptyState:
      "No conditions. The field is always shown with its default settings. Add a condition to show/hide, require, or lock the field based on other fields' values.",
    precedenceHint: 'When several conditions match, the last matching one wins.',
    name: { label: 'Name', placeholder: 'e.g. Show when bug' },
    remove: 'Remove condition',
    when: 'When',
    then: 'Then', // NOSONAR: i18n dictionary string, this object is never awaited/thenable-checked
    overrides: { hidden: 'Hidden', required: 'Required', readonly: 'Read-only' },
  },
  dynamicForm: {
    error: {
      title: 'Could not load form',
      loadFailed: 'Failed to load form definition',
      notFound: 'Form definition not found.',
    },
  },
  fieldPalette: {
    title: 'Fields',
    searchPlaceholder: 'Search fields',
    catalog: { title: 'Field types', noMatch: 'No matching field types' },
    addExtraField: 'Add extra field',
    existing: {
      title: 'Existing fields',
      emptyWithCatalog: 'Drag a field type above, or use “Add extra field”',
      allPlaced: 'All fields placed',
      noMatch: 'No matching fields',
    },
  },
  fieldSettingsPanel: {
    fieldBadge: '{field} · {type}',
    newColumnLocked: 'New column — the name is locked and can’t be changed.',
    newLabel: { label: 'Field label', description: 'The column’s display label' },
    width: { title: 'Width', half: 'Half', full: 'Full' },
    overrides: { required: 'Required', readonly: 'Read-only', hidden: 'Hidden' },
    noteOverride: {
      label: 'Label / help override',
      description: 'Leave blank to use the schema display name',
    },
    rule: {
      title: 'Validation rule',
      description: 'Checked by the form before saving and, for a column, by the server against this form version.',
      type: { label: 'Rule', none: 'None', regex: 'Matches regex', gte: 'At least', lte: 'At most' },
      value: 'Value',
      message: { label: 'Error message', description: 'Shown under the field when the rule fails' },
      invalidRegex: 'Not a valid regular expression',
    },
    fileLimits: {
      title: 'File limits',
      accept: { label: 'Allowed types', description: 'MIME types or extensions, comma-separated (image/*, .pdf). Empty allows any type.' },
      maxSize: { label: 'Max size (MB)', description: 'Largest file accepted. Empty means no limit.' },
      maxFiles: { label: 'Max files', description: 'Most files the field holds. Empty means no limit.' },
      library: {
        label: 'Add existing',
        description: 'Which existing files the user may attach.',
        all: 'Whole file library',
        related: "Only the user's own files and files on records they can read",
        none: 'Off (upload only)',
      },
    },
  },
  formBuilder: {
    defaultSectionTitle: 'Details',
    newSectionTitle: 'Section {number}',
    untitledForm: 'Untitled form',
    error: {
      loadDefinitionFailed: 'Failed to load definition',
      loadSchemaFailed: 'Failed to load collection schema',
      saveFailed: 'Failed to save definition',
      noTargetNoRights:
        'No target collection is set, and you lack the schema rights to create one. Bind this form to an existing collection instead.',
    },
    notify: {
      extrasAdded: {
        title: 'Extras column added',
        message: 'Added an “{column}” JSON column to {collection} to hold extra fields.',
      },
      fieldCreated: {
        title: 'Field created',
        message: '“{label}” was added to {collection}.',
      },
      invalidFieldName: {
        title: 'Invalid field name',
        message:
          '“{key}” isn’t a valid column name (lowercase letters, numbers, underscores; start with a letter).',
      },
      choicesRequired: {
        title: 'Choices required',
        message:
          '“{label}” is a choice field — add at least one choice in the settings panel before saving.',
      },
      nameRequired: {
        title: 'Name required',
        message: 'Enter a form name first — the new collection is named after it.',
      },
      collectionCreated: {
        title: 'Collection created',
        message: { other: 'Created “{collection}” with {count} field(s).' },
      },
      fieldsAdded: {
        title: 'Fields added',
        message: { other: 'Provisioned {count} new field(s) on {collection}.' },
      },
      saved: { title: 'Saved', message: '“{name}” has been saved.' },
      saveFailed: { title: 'Save failed' },
    },
    dragOverlay: { newField: 'New field', section: 'Section' },
    noPermission: {
      title: 'Not allowed',
      message: 'You need create or update permission on the {collection} collection to build forms.',
    },
    name: { label: 'Form name', placeholder: 'e.g. Bug report form' },
    key: {
      label: 'Key (optional)',
      description: 'Distinguishes forms that share a collection',
      placeholder: 'e.g. bug',
    },
    save: 'Save',
    targetCollection: 'Target collection: {collection}',
    autoCreateHint:
      'A new {prefix}-prefixed collection will be created from the form name when you save — every field becomes a real, searchable column.',
    tabs: { build: 'Build', preview: 'Preview' },
    settingsEmptyState: 'Select a field to edit its width, required/hidden settings, and conditions.',
  },
  formPreview: {
    emptyState: 'Add fields to a section to see a live preview.',
    offlineHint:
      'Preview — the new collection isn’t created yet, so this renders your in-progress fields. Conditions are live; submitting does nothing.',
    boundHint: 'Preview — submitting here does not create a record.',
  },
  formsEmptyState: {
    title: 'Form definitions collection not found',
    intro:
      "The form builder stores form definitions as items in a collection named {collection}, which doesn't exist yet.",
    introCanCreate: 'Create it in one click below, or set it up manually with these fields:',
    introManual: 'Create it once via the Data Model editor (or the DDL API) with these fields:',
    fields: {
      id: '{field} — uuid (primary key)',
      name: '{field} — string (form name)',
      targetCollection: '{field} — string (collection the form targets)',
      key: '{field} — string, nullable (optional form discriminator)',
      definition: '{field} — json (the form definition body)',
    },
    systemPrefixWarning: 'It must not be a {prefix}-prefixed system collection.',
    reloadHint: 'Once created, reload this page.',
    createCollection: 'Create collection',
    error: { createFailed: 'Failed to create the collection' },
  },
  nameFieldModal: {
    title: 'Name the new field',
    interfaceHint: 'New {interfaceLabel} field',
    columnName: {
      label: 'Column name',
      description: 'The real column name (snake_case). This can’t be changed later.',
      placeholder: 'e.g. steps_to_reproduce',
    },
    derivedKey: 'Column: {fieldKey}',
    cancel: 'Cancel',
    submit: 'Add field',
  },
  formVersions: {
    publish: 'Publish',
    saveDraft: 'Save draft',
    tabs: { versions: 'Versions', permissions: 'Permission by state' },
    status: { draftCurrent: 'Draft · current v{version}', draftOnly: 'Draft · not published' },
    publishModal: {
      title: 'Publish v{version}',
      effectiveDate: {
        label: 'Effective from',
        description: 'New submissions use this version from this date. Earlier submissions keep the version they were filled on.',
      },
      note: { label: 'Note', placeholder: 'What changed' },
      cancel: 'Cancel',
      confirm: 'Publish',
    },
    notify: {
      published: { title: 'Published', message: '"{name}" v{version} published.' },
      publishFailed: { title: 'Could not publish' },
      permissionConflicts: {
        title: 'Some state rules were not applied',
        message: '{count} role(s) already have a hand-written rule on this collection. It was left as it is; tighten it in Access Control so the state table takes effect.',
      },
      nonAtomicPublish: {
        title: 'Published without an atomic permission update',
        message: 'This backend has no atomic permission-set endpoint, so the state rules were written one call at a time. If publishing failed part way, publish again to finish.',
      },
      legacyCleanupFailed: {
        title: 'Old state rules were not removed',
        message: '{count} rule(s) made by an earlier publish could not be removed. Remove them in Access Control.',
      },
      fileLimitsSyncFailed: {
        title: 'File limits not saved on the field',
        message: 'The limits of {fields} could not be written to the field, so only the browser checks them. Set them in the data model or publish again.',
      },
      draftSaved: { title: 'Draft saved', message: 'You can come back and finish it later.' },
      draftSaveFailed: { title: 'Could not save the draft' },
      draftLoadFailed: { title: 'Your saved draft could not be loaded' },
      draftRemoveFailed: { title: 'The draft could not be removed after submitting' },
    },
    draftSavedAt: 'Draft saved {time}',
    draftRestored: 'Your saved draft from {time} has been restored. Continue where you left off.',
    problems: {
      missing: 'Column "{field}" does not exist in the collection.',
      typeChanged: 'Column "{field}" is {actual}; the last version recorded {expected}.',
    },
    versionsPanel: {
      empty: 'No published versions yet. Until you publish, submissions use the draft.',
      saveFirst: 'Save the form to see its versions.',
      loadFailed: 'Could not load the versions. Is the versions collection set up?',
      column: { version: 'Version', effective: 'Effective from', publishedBy: 'Published by', note: 'Note' },
      current: 'Current',
      scheduled: 'Scheduled',
      view: 'View',
    },
    permissionsEditor: {
      intro: 'Rules are generated on publish and filter on the status column. They never grant more than this table, and hand-written rules are left alone.',
      workflow: { label: 'Workflow', placeholder: 'Pick a workflow', none: 'No workflow' },
      statusField: {
        label: 'Column that stores the state',
        description: 'The field in {collection} where the workflow writes the current state (for example status). Not a state name.',
      },
      policies: {
        label: 'Policies',
        description:
          'Access policies, as attached to roles, that get per-state access. Everyone holding a role with one of these policies gets the access you set below.',
        placeholder: 'Pick the policies to grant',
        showAll: 'Show all policies (including platform and admin ones)',
      },
      systemPolicy: {
        cell: 'Not applicable: admin access bypasses permission rules',
        notice:
          'This form includes admin or platform policies ({policies}). They already have full access, so publishing writes no rules for them.',
      },
      orphaned: {
        notice: 'Saved access for states no longer in this workflow: {states}. It has no effect until removed.',
        remove: 'Remove',
      },
      editableFields: {
        label: 'Editable fields',
        placeholder: 'All form fields',
        help: 'Fields this policy may change in states set to Edit. Empty means every form field.',
      },
      hiddenFields: {
        label: 'Hidden fields',
        placeholder: 'No hidden fields',
        help: 'Fields this policy can neither see nor change, in every state. Empty means none are hidden.',
      },
      stateColumn: 'State',
      none: '—',
      view: 'View',
      edit: 'Edit',
      scope: { label: 'Records', all: 'All records', own: 'Own records only', team: 'My team',
        help: 'All records: every row in this state. Own records only: rows the user created themselves (needs a user_created field). My team: rows whose team column matches the user\'s team.' },
      teamField: {
        label: 'Team column on the record (optional)',
        description: 'Only needed for "My team". The field in {collection} that says which team the record belongs to.',
      },
      userTeamField: {
        label: 'Team column on users (optional)',
        description: 'The field on each user that says their team. Leave empty if it has the same name as above.',
      },
      teamFieldMissing: 'Set the team column, or the "My team" cells grant nothing.',
      ownFieldMissing:
        '{collection} has no user_created field, so "Own records only" cells match no records. Add a user_created field or pick another scope.',
      statusFieldMissing:
        '"{field}" is not a field of {collection}. Pick the field that stores the state (for example status), not a state name.',
      setUpTeam: 'Set up "My team"',
      scopeHelp:
        'Records: "All records" = every row in that state. "Own records only" = only rows the user created themselves (read from the user_created field). "My team" = rows whose team column matches the user\'s team. This is not the assignee: the assignee is who must act next in the workflow inbox.',
      assignment: {
        conflict: 'Records in {collection} follow {workflow}. Rules for other states will match no records.',
        useAssigned: 'Use {workflow}',
        missing:
          'No workflow runs on {collection} yet: choosing a workflow here only sets up these permission rules, it does not start the workflow on new records.',
        create: 'Create workflow assignment',
        created: 'Records in {collection} now follow {workflow}.',
        adminOnly: 'Ask an administrator to create a workflow assignment for {collection} (Workflow assignments).',
        createFailed: 'Could not create the workflow assignment.',
      },
      noStates: 'The workflow has no states.',
      loadFailed: 'Could not load workflows or policies.',
    },
    readOnly: {
      shownOnVersion: 'Shown as filled on form v{version}. Read-only.',
      shownOnOlderVersion: 'Shown as filled on form v{version} (current is v{current}). Read-only.',
      draftDefinition: 'Shown with the form draft. Read-only.',
      print: 'Print',
    },
  },
  submissions: {
    title: 'Submissions',
    subtitle: 'Responses to {form}, newest first. Stored in {collection}.',
    button: 'Submissions',
    record: 'Submission',
    submittedAt: 'Submitted',
    submittedBy: 'Submitted by',
    allRows: 'This collection does not record which form a row came from, so every row of {collection} is listed.',
    instances: 'Instances of this workflow',
    collectionSubmissions: 'Submissions in {collection}',
    loadFailed: 'Could not load the form.',
  },
  formElements: {
    title: 'Form elements',
    kinds: {
      decimal: 'Decimal',
      email: 'Email',
      phone: 'Phone',
      repeater: 'Repeating group',
      instruction: 'Instruction text',
      divider: 'Divider',
    },
    badge: { decimal: 'decimal', email: 'email', phone: 'phone', repeater: 'rows', instruction: 'text', divider: 'divider' },
    defaultInstruction: 'Instructions for the person filling in this form.',
    phoneInvalid: 'Enter a valid phone number',
    emailInvalid: 'Enter a valid email address',
    settings: {
      pattern: {
        label: 'Format pattern',
        description: 'Regular expression the number must match. Empty uses the default (digits, spaces, dashes, brackets, optional +).',
        e164: 'Use E.164 (+6591234567)',
      },
      validationMessage: { label: 'Error message', description: 'Shown when the value does not match the format.' },
      instructionText: 'Instruction text',
      dividerTitle: 'Divider title',
      children: {
        title: 'Row fields',
        key: 'Key',
        name: 'Label',
        type: 'Type',
        required: 'Required',
        add: 'Add row field',
        remove: 'Remove row field',
        types: { string: 'Text', text: 'Long text', integer: 'Whole number', decimal: 'Decimal', boolean: 'Yes/No', date: 'Date' },
      },
    },
  },
  itemAccess: {
    editableOnVersion: 'Shown on form v{version} as filled.',
    viewOnly: 'You can view this record but not edit it in its current state.',
    noAccess: 'You do not have access to this record.',
    rightsFailed: 'Could not check your access to this record, so it is shown read-only.',
  },
  integrations: formIntegrationsDefaults,
};

export const formsId: FormsTranslations = {
  interfaceCatalog: {
    label: {
      input: 'Input teks',
      inputMultiline: 'Teks multibaris',
      inputCode: 'Kode / JSON',
      inputHash: 'Hash (tersamar)',
      tags: 'Tag',
      inputRichTextHtml: 'Teks kaya (WYSIWYG)',
      inputRichTextMd: 'Teks kaya (Markdown)',
      inputBlockEditor: 'Editor blok',
      selectDropdown: 'Dropdown (pilihan)',
      selectRadio: 'Radio (pilihan)',
      selectMultipleCheckbox: 'Kotak centang (banyak)',
      selectMultipleCheckboxTree: 'Kotak centang (pohon)',
      selectMultipleDropdown: 'Dropdown pilihan ganda',
      selectIcon: 'Pemilih ikon',
      selectColor: 'Pemilih warna',
      boolean: 'Kotak centang',
      toggle: 'Sakelar',
      slider: 'Penggeser',
      datetime: 'Pemilih tanggal / waktu',
      map: 'Peta (geometri)',
    },
    group: {
      text: 'Teks',
      richContent: 'Konten kaya',
      selection: 'Pilihan',
      numericAndDate: 'Numerik & tanggal',
      geospatial: 'Geospasial',
    },
  },
  fieldName: {
    error: {
      required: 'Nama kolom wajib diisi',
      invalidPattern: 'Gunakan huruf kecil, angka, dan garis bawah (diawali dengan huruf)',
      duplicate: 'Kolom dengan nama ini sudah ada',
    },
  },
  addFieldModal: {
    title: 'Tambah kolom',
    label: { label: 'Label', placeholder: 'mis. Langkah untuk mereproduksi' },
    fieldKey: {
      label: 'Kunci kolom',
      description: 'Nama kolom / properti (snake_case)',
      placeholder: 'langkah_untuk_mereproduksi',
    },
    type: { label: 'Tipe' },
    typeOptions: {
      string: 'Teks (pendek)',
      text: 'Teks (panjang)',
      integer: 'Angka (bilangan bulat)',
      bigInteger: 'Angka (bilangan bulat besar)',
      float: 'Angka (desimal)',
      decimal: 'Angka (desimal tetap)',
      boolean: 'Boolean',
      date: 'Tanggal',
      time: 'Waktu',
      dateTime: 'Tanggal & waktu',
      json: 'JSON',
      csv: 'CSV (daftar nilai)',
    },
    interface: {
      label: 'Antarmuka',
      description: 'Hanya antarmuka yang kompatibel dengan tipe',
      autoOption: 'Otomatis ({interface})',
    },
    storage: {
      title: 'Penyimpanan',
      column: 'Kolom nyata',
      extras: 'Ekstra (jsonb)',
      columnHint: 'Kolom DaaS nyata yang dapat dicari/diurutkan, disediakan melalui API skema.',
      extrasHint:
        'Disimpan di kolom jsonb extras milik koleksi — tidak dapat dicari di server dan tidak memiliki izin tersendiri.',
      noSchemaRights:
        'Penyediaan kolom nyata memerlukan hak skema DaaS yang tidak Anda miliki — kolom baru disimpan sebagai extras.',
      fullNoRights:
        'Koleksi penyimpanan penuh ini tidak memiliki kolom extras, dan menambahkan kolom nyata memerlukan hak skema DaaS yang tidak Anda miliki.',
      fullHint:
        'Koleksi penyimpanan penuh — setiap kolom adalah kolom DaaS nyata yang dapat dicari (tanpa kolom extras).',
    },
    required: { label: 'Wajib diisi' },
    index: {
      label: 'Indeks kolom ini',
      description: 'Buat indeks B-tree — pilih ini jika kolom akan difilter atau diurutkan.',
    },
    error: { createFailed: 'Gagal membuat kolom' },
    cancel: 'Batal',
    submitColumn: 'Buat kolom',
    submitExtras: 'Tambah kolom ekstra',
  },
  builderCanvas: {
    emptyState: 'Tambahkan bagian, lalu seret kolom dari palet untuk mulai menyusun formulir.',
    addSection: 'Tambah bagian',
  },
  builderFieldRow: {
    dragHandle: 'Seret untuk mengurutkan',
    remove: 'Hapus kolom',
    hiddenTooltip: 'Tersembunyi secara bawaan',
    badge: {
      missing: 'hilang',
      extra: 'ekstra',
      required: 'wajib',
      conditions: { other: '{count} kondisi' },
      width: { half: 'setengah', full: 'penuh' },
    },
  },
  builderSection: {
    dragHandle: 'Seret untuk mengurutkan bagian',
    titlePlaceholder: 'Judul bagian',
    remove: 'Hapus bagian',
    emptyState: 'Seret kolom ke sini',
  },
  choicesInput: {
    label: 'Pilihan',
    description: 'Satu per baris. Gunakan label=nilai untuk menetapkan nilai terpisah.',
    placeholder: 'Rendah\nSedang\nTinggi',
  },
  conditionsEditor: {
    defaultName: 'Kondisi {number}',
    title: 'Kondisi',
    add: 'Tambah kondisi',
    emptyState:
      'Tidak ada kondisi. Kolom selalu ditampilkan dengan pengaturan bawaannya. Tambahkan kondisi untuk menampilkan/menyembunyikan, mewajibkan, atau mengunci kolom berdasarkan nilai kolom lain.',
    precedenceHint: 'Jika beberapa kondisi cocok, kondisi terakhir yang cocok akan digunakan.',
    name: { label: 'Nama', placeholder: 'mis. Tampilkan saat bug' },
    remove: 'Hapus kondisi',
    when: 'Jika',
    then: 'Maka', // NOSONAR: i18n dictionary string, this object is never awaited/thenable-checked
    overrides: { hidden: 'Tersembunyi', required: 'Wajib diisi', readonly: 'Hanya baca' },
  },
  dynamicForm: {
    error: {
      title: 'Tidak dapat memuat formulir',
      loadFailed: 'Gagal memuat definisi formulir',
      notFound: 'Definisi formulir tidak ditemukan.',
    },
  },
  fieldPalette: {
    title: 'Kolom',
    searchPlaceholder: 'Cari kolom',
    catalog: { title: 'Tipe kolom', noMatch: 'Tidak ada tipe kolom yang cocok' },
    addExtraField: 'Tambah kolom ekstra',
    existing: {
      title: 'Kolom yang ada',
      emptyWithCatalog: 'Seret tipe kolom di atas, atau gunakan “Tambah kolom ekstra”',
      allPlaced: 'Semua kolom sudah ditempatkan',
      noMatch: 'Tidak ada kolom yang cocok',
    },
  },
  fieldSettingsPanel: {
    fieldBadge: '{field} · {type}',
    newColumnLocked: 'Kolom baru — namanya terkunci dan tidak dapat diubah.',
    newLabel: { label: 'Label kolom', description: 'Label tampilan kolom' },
    width: { title: 'Lebar', half: 'Setengah', full: 'Penuh' },
    overrides: { required: 'Wajib diisi', readonly: 'Hanya baca', hidden: 'Tersembunyi' },
    noteOverride: {
      label: 'Penimpaan label / bantuan',
      description: 'Kosongkan untuk memakai nama tampilan dari skema',
    },
    rule: {
      title: 'Aturan validasi',
      description: 'Diperiksa oleh formulir sebelum disimpan dan, untuk kolom, oleh server sesuai versi formulir ini.',
      type: { label: 'Aturan', none: 'Tidak ada', regex: 'Cocok dengan regex', gte: 'Paling sedikit', lte: 'Paling banyak' },
      value: 'Nilai',
      message: { label: 'Pesan galat', description: 'Ditampilkan di bawah kolom saat aturan gagal' },
      invalidRegex: 'Bukan ekspresi reguler yang valid',
    },
    fileLimits: {
      title: 'Batas berkas',
      accept: { label: 'Tipe yang diizinkan', description: 'Tipe MIME atau ekstensi, dipisah koma (image/*, .pdf). Kosong mengizinkan semua tipe.' },
      maxSize: { label: 'Ukuran maks. (MB)', description: 'Berkas terbesar yang diterima. Kosong berarti tanpa batas.' },
      maxFiles: { label: 'Jumlah berkas maks.', description: 'Jumlah berkas terbanyak pada kolom ini. Kosong berarti tanpa batas.' },
      library: {
        label: 'Tambah yang ada',
        description: 'Berkas yang sudah ada yang boleh dilampirkan pengguna.',
        all: 'Seluruh pustaka berkas',
        related: 'Hanya berkas milik pengguna dan berkas pada data yang dapat dibacanya',
        none: 'Nonaktif (hanya unggah)',
      },
    },
  },
  formBuilder: {
    defaultSectionTitle: 'Detail',
    newSectionTitle: 'Bagian {number}',
    untitledForm: 'Formulir tanpa judul',
    error: {
      loadDefinitionFailed: 'Gagal memuat definisi',
      loadSchemaFailed: 'Gagal memuat skema koleksi',
      saveFailed: 'Gagal menyimpan definisi',
      noTargetNoRights:
        'Koleksi target belum ditetapkan, dan Anda tidak memiliki hak skema untuk membuatnya. Hubungkan formulir ini ke koleksi yang sudah ada.',
    },
    notify: {
      extrasAdded: {
        title: 'Kolom extras ditambahkan',
        message: 'Kolom JSON “{column}” ditambahkan ke {collection} untuk menampung kolom ekstra.',
      },
      fieldCreated: {
        title: 'Kolom dibuat',
        message: '“{label}” ditambahkan ke {collection}.',
      },
      invalidFieldName: {
        title: 'Nama kolom tidak valid',
        message:
          '“{key}” bukan nama kolom yang valid (huruf kecil, angka, garis bawah; diawali dengan huruf).',
      },
      choicesRequired: {
        title: 'Pilihan wajib diisi',
        message:
          '“{label}” adalah kolom pilihan — tambahkan setidaknya satu pilihan di panel pengaturan sebelum menyimpan.',
      },
      nameRequired: {
        title: 'Nama wajib diisi',
        message: 'Masukkan nama formulir terlebih dahulu — koleksi baru dinamai berdasarkan nama tersebut.',
      },
      collectionCreated: {
        title: 'Koleksi dibuat',
        message: { other: 'Koleksi “{collection}” dibuat dengan {count} kolom.' },
      },
      fieldsAdded: {
        title: 'Kolom ditambahkan',
        message: { other: '{count} kolom baru disediakan di {collection}.' },
      },
      saved: { title: 'Tersimpan', message: '“{name}” telah disimpan.' },
      saveFailed: { title: 'Gagal menyimpan' },
    },
    dragOverlay: { newField: 'Kolom baru', section: 'Bagian' },
    noPermission: {
      title: 'Tidak diizinkan',
      message: 'Anda memerlukan izin buat atau ubah pada koleksi {collection} untuk menyusun formulir.',
    },
    name: { label: 'Nama formulir', placeholder: 'mis. Formulir laporan bug' },
    key: {
      label: 'Kunci (opsional)',
      description: 'Membedakan formulir yang berbagi koleksi',
      placeholder: 'mis. bug',
    },
    save: 'Simpan',
    targetCollection: 'Koleksi target: {collection}',
    autoCreateHint:
      'Koleksi baru berawalan {prefix} akan dibuat dari nama formulir saat Anda menyimpan — setiap kolom menjadi kolom nyata yang dapat dicari.',
    tabs: { build: 'Susun', preview: 'Pratinjau' },
    settingsEmptyState: 'Pilih kolom untuk mengubah lebar, pengaturan wajib/tersembunyi, dan kondisinya.',
  },
  formPreview: {
    emptyState: 'Tambahkan kolom ke sebuah bagian untuk melihat pratinjau langsung.',
    offlineHint:
      'Pratinjau — koleksi baru belum dibuat, jadi ini menampilkan kolom yang sedang Anda susun. Kondisi berjalan langsung; mengirim tidak melakukan apa pun.',
    boundHint: 'Pratinjau — mengirim di sini tidak membuat rekaman.',
  },
  formsEmptyState: {
    title: 'Koleksi definisi formulir tidak ditemukan',
    intro:
      'Pembuat formulir menyimpan definisi formulir sebagai item di koleksi bernama {collection}, yang belum ada.',
    introCanCreate: 'Buat dengan sekali klik di bawah, atau siapkan secara manual dengan kolom-kolom berikut:',
    introManual: 'Buat sekali melalui editor Model Data (atau API DDL) dengan kolom-kolom berikut:',
    fields: {
      id: '{field} — uuid (kunci utama)',
      name: '{field} — string (nama formulir)',
      targetCollection: '{field} — string (koleksi target formulir)',
      key: '{field} — string, nullable (pembeda formulir opsional)',
      definition: '{field} — json (isi definisi formulir)',
    },
    systemPrefixWarning: 'Tidak boleh berupa koleksi sistem berawalan {prefix}.',
    reloadHint: 'Setelah dibuat, muat ulang halaman ini.',
    createCollection: 'Buat koleksi',
    error: { createFailed: 'Gagal membuat koleksi' },
  },
  nameFieldModal: {
    title: 'Beri nama kolom baru',
    interfaceHint: 'Kolom {interfaceLabel} baru',
    columnName: {
      label: 'Nama kolom',
      description: 'Nama kolom sebenarnya (snake_case). Ini tidak dapat diubah nanti.',
      placeholder: 'mis. langkah_untuk_mereproduksi',
    },
    derivedKey: 'Kolom: {fieldKey}',
    cancel: 'Batal',
    submit: 'Tambah kolom',
  },
  formVersions: {
    publish: 'Terbitkan',
    saveDraft: 'Simpan draf',
    tabs: { versions: 'Versi', permissions: 'Izin per status' },
    status: { draftCurrent: 'Draf · versi aktif v{version}', draftOnly: 'Draf · belum diterbitkan' },
    publishModal: {
      title: 'Terbitkan v{version}',
      effectiveDate: {
        label: 'Berlaku mulai',
        description: 'Kiriman baru memakai versi ini mulai tanggal ini. Kiriman sebelumnya tetap memakai versi saat diisi.',
      },
      note: { label: 'Catatan', placeholder: 'Apa yang berubah' },
      cancel: 'Batal',
      confirm: 'Terbitkan',
    },
    notify: {
      published: { title: 'Diterbitkan', message: '"{name}" v{version} diterbitkan.' },
      publishFailed: { title: 'Tidak dapat menerbitkan' },
      permissionConflicts: {
        title: 'Sebagian aturan status tidak diterapkan',
        message: '{count} peran sudah memiliki aturan buatan tangan pada koleksi ini. Aturan itu dibiarkan; perketat di Kontrol Akses agar tabel status berlaku.',
      },
      nonAtomicPublish: {
        title: 'Diterbitkan tanpa pembaruan izin atomik',
        message: 'Backend ini tidak memiliki endpoint set izin atomik, sehingga aturan status ditulis satu per satu. Jika penerbitan gagal di tengah jalan, terbitkan lagi untuk menyelesaikannya.',
      },
      legacyCleanupFailed: {
        title: 'Aturan status lama tidak dihapus',
        message: '{count} aturan dari penerbitan sebelumnya tidak dapat dihapus. Hapus di Kontrol Akses.',
      },
      fileLimitsSyncFailed: {
        title: 'Batas file tidak disimpan di field',
        message: 'Batas {fields} tidak dapat ditulis ke field, jadi hanya browser yang memeriksanya. Atur di model data atau terbitkan lagi.',
      },
      draftSaved: { title: 'Draf disimpan', message: 'Anda dapat kembali dan menyelesaikannya nanti.' },
      draftSaveFailed: { title: 'Tidak dapat menyimpan draf' },
      draftLoadFailed: { title: 'Draf tersimpan Anda tidak dapat dimuat' },
      draftRemoveFailed: { title: 'Draf tidak dapat dihapus setelah dikirim' },
    },
    draftSavedAt: 'Draf disimpan {time}',
    draftRestored: 'Draf tersimpan Anda dari {time} telah dipulihkan. Lanjutkan dari bagian terakhir.',
    problems: {
      missing: 'Kolom "{field}" tidak ada di koleksi.',
      typeChanged: 'Kolom "{field}" bertipe {actual}; versi terakhir mencatat {expected}.',
    },
    versionsPanel: {
      empty: 'Belum ada versi yang diterbitkan. Sebelum diterbitkan, kiriman memakai draf.',
      saveFirst: 'Simpan formulir untuk melihat versinya.',
      loadFailed: 'Tidak dapat memuat versi. Apakah koleksi versi sudah disiapkan?',
      column: { version: 'Versi', effective: 'Berlaku mulai', publishedBy: 'Diterbitkan oleh', note: 'Catatan' },
      current: 'Aktif',
      scheduled: 'Terjadwal',
      view: 'Lihat',
    },
    permissionsEditor: {
      intro: 'Aturan dibuat saat diterbitkan dan menyaring kolom status. Aturan tidak pernah memberi lebih dari tabel ini, dan aturan buatan tangan dibiarkan.',
      workflow: { label: 'Alur kerja', placeholder: 'Pilih alur kerja', none: 'Tanpa alur kerja' },
      statusField: {
        label: 'Kolom yang menyimpan status',
        description: 'Field di {collection} tempat alur kerja menulis status saat ini (misalnya status). Bukan nama status.',
      },
      policies: {
        label: 'Kebijakan',
        description:
          'Kebijakan akses, sebagaimana dilekatkan pada peran, yang mendapat akses per status. Semua pemegang peran dengan salah satu kebijakan ini mendapat akses yang diatur di bawah.',
        placeholder: 'Pilih kebijakan yang diberi akses',
        showAll: 'Tampilkan semua kebijakan (termasuk kebijakan platform dan admin)',
      },
      systemPolicy: {
        cell: 'Tidak berlaku: akses admin melewati aturan izin',
        notice:
          'Formulir ini memuat kebijakan admin atau platform ({policies}). Kebijakan itu sudah punya akses penuh, jadi publikasi tidak menulis aturan untuknya.',
      },
      orphaned: {
        notice: 'Akses tersimpan untuk status yang tidak lagi ada di alur kerja ini: {states}. Tidak berpengaruh sampai dihapus.',
        remove: 'Hapus',
      },
      editableFields: {
        label: 'Kolom yang dapat diubah',
        placeholder: 'Semua kolom formulir',
        help: 'Kolom yang boleh diubah kebijakan ini pada status Edit. Kosong berarti semua kolom formulir.',
      },
      hiddenFields: {
        label: 'Kolom tersembunyi',
        placeholder: 'Tidak ada kolom tersembunyi',
        help: 'Kolom yang tidak dapat dilihat maupun diubah kebijakan ini, di semua status. Kosong berarti tidak ada yang disembunyikan.',
      },
      stateColumn: 'Status',
      none: '—',
      view: 'Lihat',
      edit: 'Ubah',
      scope: { label: 'Data', all: 'Semua data', own: 'Hanya data sendiri', team: 'Tim saya',
        help: 'Semua data: setiap baris pada status ini. Hanya data sendiri: baris yang dibuat oleh pengguna itu sendiri (perlu kolom user_created). Tim saya: baris yang kolom timnya sama dengan tim pengguna.' },
      teamField: {
        label: 'Kolom tim pada data (opsional)',
        description: 'Hanya untuk "Tim saya". Field di {collection} yang menyebut tim pemilik data.',
      },
      userTeamField: {
        label: 'Kolom tim pada pengguna (opsional)',
        description: 'Field pada setiap pengguna yang menyebut timnya. Kosongkan jika namanya sama dengan di atas.',
      },
      teamFieldMissing: 'Isi kolom tim, atau sel "Tim saya" tidak memberi akses apa pun.',
      ownFieldMissing:
        '{collection} tidak punya kolom user_created, jadi sel "Hanya data sendiri" tidak cocok dengan data apa pun. Tambahkan kolom user_created atau pilih cakupan lain.',
      statusFieldMissing:
        '"{field}" bukan field di {collection}. Pilih field yang menyimpan status (misalnya status), bukan nama status.',
      setUpTeam: 'Atur "Tim saya"',
      scopeHelp:
        'Data: Semua data / Hanya data sendiri: baris yang dibuat pengguna ini / Tim saya: baris yang kolom timnya sama dengan tim pengguna. Ini bukan penanggung jawab (assignee): penanggung jawab adalah orang yang harus bertindak berikutnya di kotak masuk alur kerja.',
      assignment: {
        conflict: 'Data di {collection} mengikuti {workflow}. Aturan untuk status lain tidak akan cocok dengan data apa pun.',
        useAssigned: 'Gunakan {workflow}',
        missing:
          'Belum ada alur kerja yang berjalan di {collection}: memilih alur kerja di sini hanya menyiapkan aturan izin ini, tidak menjalankan alur kerja pada data baru.',
        create: 'Buat penetapan alur kerja',
        created: 'Data di {collection} sekarang mengikuti {workflow}.',
        adminOnly: 'Minta administrator membuat penetapan alur kerja untuk {collection} (Penetapan alur kerja).',
        createFailed: 'Tidak dapat membuat penetapan alur kerja.',
      },
      noStates: 'Alur kerja tidak memiliki status.',
      loadFailed: 'Tidak dapat memuat alur kerja atau kebijakan.',
    },
    readOnly: {
      shownOnVersion: 'Ditampilkan sesuai formulir v{version} saat diisi. Hanya baca.',
      shownOnOlderVersion: 'Ditampilkan sesuai formulir v{version} saat diisi (versi aktif v{current}). Hanya baca.',
      draftDefinition: 'Ditampilkan dengan draf formulir. Hanya baca.',
      print: 'Cetak',
    },
  },
  submissions: {
    title: 'Kiriman',
    subtitle: 'Jawaban untuk {form}, terbaru di atas. Disimpan di {collection}.',
    button: 'Kiriman',
    record: 'Kiriman',
    submittedAt: 'Dikirim',
    submittedBy: 'Dikirim oleh',
    allRows: 'Koleksi ini tidak mencatat formulir asal setiap baris, jadi semua baris {collection} ditampilkan.',
    instances: 'Instans alur kerja ini',
    collectionSubmissions: 'Kiriman di {collection}',
    loadFailed: 'Tidak dapat memuat formulir.',
  },
  formElements: {
    title: 'Elemen formulir',
    kinds: {
      decimal: 'Desimal',
      email: 'Email',
      phone: 'Telepon',
      repeater: 'Grup berulang',
      instruction: 'Teks instruksi',
      divider: 'Pemisah',
    },
    badge: { decimal: 'desimal', email: 'email', phone: 'telepon', repeater: 'baris', instruction: 'teks', divider: 'pemisah' },
    defaultInstruction: 'Petunjuk untuk orang yang mengisi formulir ini.',
    phoneInvalid: 'Masukkan nomor telepon yang valid',
    emailInvalid: 'Masukkan alamat email yang valid',
    settings: {
      pattern: {
        label: 'Pola format',
        description: 'Ekspresi reguler yang harus dicocokkan nomor. Kosong memakai bawaan (angka, spasi, tanda hubung, kurung, + opsional).',
        e164: 'Pakai E.164 (+6591234567)',
      },
      validationMessage: { label: 'Pesan galat', description: 'Ditampilkan saat nilai tidak sesuai format.' },
      instructionText: 'Teks instruksi',
      dividerTitle: 'Judul pemisah',
      children: {
        title: 'Kolom baris',
        key: 'Kunci',
        name: 'Label',
        type: 'Tipe',
        required: 'Wajib',
        add: 'Tambah kolom baris',
        remove: 'Hapus kolom baris',
        types: { string: 'Teks', text: 'Teks panjang', integer: 'Bilangan bulat', decimal: 'Desimal', boolean: 'Ya/Tidak', date: 'Tanggal' },
      },
    },
  },
  itemAccess: {
    editableOnVersion: 'Ditampilkan sesuai formulir v{version} saat diisi.',
    viewOnly: 'Anda dapat melihat data ini tetapi tidak dapat mengubahnya pada status saat ini.',
    noAccess: 'Anda tidak memiliki akses ke data ini.',
    rightsFailed: 'Akses Anda ke data ini tidak dapat diperiksa, jadi ditampilkan hanya baca.',
  },
  integrations: formIntegrationsId,
};
