/**
 * Field Interface Mapper
 * Maps database field types to appropriate interface components
 * Supports explicit meta.interface from daas_fields table
 *
 * Ported from main-nextjs for shared use across Buildpad projects.
 */

import type { Field } from "@buildpad/types";
import { isNewItem } from "./is-new-item";
import {
  interfaceAliasMap,
  isNonFlatRelationalInterface,
  isPresentationInterface,
  normalizeInterfaceId,
} from "./interface-manifest";

/**
 * Normalize DaaS rich-text toolbar items to match RichTextHTML expectations.
 * DaaS stores "link" but the component checks for "customLink".
 */
function normalizeRichTextToolbar(toolbar?: string[]): string[] | undefined {
  if (!toolbar) return undefined;
  return toolbar.map((item) => (item === "link" ? "customLink" : item));
}

/**
 * Return a shallow copy of `obj` without the specified keys.
 * Used to prevent double-passing props that are explicitly mapped.
 */
function omitKeys(
  obj: Record<string, unknown> | undefined,
  keys: string[],
): Record<string, unknown> {
  if (!obj) return {};
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!keys.includes(k)) result[k] = v;
  }
  return result;
}

/**
 * Every id `getFieldInterface` returns as `type` — the rendered entries of
 * `INTERFACE_MANIFEST` (interface-manifest.ts) — plus four deprecated
 * literals it never returns.
 */
export type InterfaceType =
  | "input"
  | "input-code"
  | "input-hash"
  | "input-multiline"
  | "input-autocomplete-api"
  | "input-block-editor"
  | "boolean"
  | "datetime"
  | "select-dropdown"
  | "select-radio"
  | "select-icon"
  | "select-color"
  | "slider"
  /** @deprecated Never returned: the `textarea` id resolves to `input-multiline`. */
  | "textarea"
  /** @deprecated Never returned: numeric fields resolve to `input`. */
  | "number"
  /** @deprecated Never returned: uuid fields resolve to `input`. */
  | "uuid"
  | "input-rich-text-html"
  | "input-rich-text-md"
  | "tags"
  | "presentation-divider"
  | "presentation-notice"
  /** @deprecated Never returned: the `list-m2o` id resolves to `select-dropdown-m2o`. */
  | "list-m2o"
  | "select-dropdown-m2o"
  | "list-o2m"
  | "list-m2m"
  | "list-m2a"
  | "file"
  | "file-image"
  | "files"
  | "map"
  | "toggle"
  | "select-multiple-checkbox"
  | "select-multiple-dropdown"
  | "select-multiple-checkbox-tree"
  | "collection-item-dropdown"
  | "workflow-button"
  | "group-detail"
  | "group-accordion"
  | "group-raw"
  | "system-token"
  | "system-permissions"
  | "repeater";

export interface InterfaceConfig {
  /** Interface component type */
  type: InterfaceType;
  /** Additional component props */
  props?: Record<string, unknown>;
}

/**
 * Map database field type to interface component
 * Priority: meta.interface (explicit) > type-based mapping (inferred)
 * Based on DaaS field type mapping logic
 */
/**
 * Interface ids that `registry.json` and the DaaS `/api/interfaces` catalog
 * use, mapped to the ids this mapper resolves. A field saved with the registry
 * id used to fall through to the type-based fallback — `input-tags` on a
 * `json` column rendered as a JSON code editor instead of the tags input, and
 * `input-map` still did until this table covered it.
 *
 * Derived from the manifest's registry aliases (interface-manifest.ts), which
 * `normalizeInterfaceId` resolves together with the legacy ids. The mapper
 * copies it once at load, so changing this object at runtime has no effect.
 */
export const REGISTRY_INTERFACE_ALIASES: Record<string, string> = interfaceAliasMap("registry");

export function getFieldInterface(field: Field): InterfaceConfig {
  const { type, schema, meta } = field;
  const dataType = schema?.data_type?.toLowerCase();

  // Priority 1: Check for explicit interface in meta (from daas_fields table)
  if (meta?.interface) {
    const explicitInterface = resolveExplicitInterface(
      meta.interface,
      meta?.options ?? undefined,
    );
    if (explicitInterface) {
      return explicitInterface;
    }
  }

  // Priority 2: Type-based mapping (fallback)
  return getTypeBasedInterface(type, schema, dataType);
}

/** Registry alias → renderer id, fixed at load (see REGISTRY_INTERFACE_ALIASES). */
const RENDERER_ID_BY_REGISTRY_ALIAS: ReadonlyMap<string, string> = new Map(
  Object.entries(REGISTRY_INTERFACE_ALIASES),
);

/**
 * Resolve an explicit meta.interface value to an interface config.
 *
 * The switch first sees the id with only the registry aliases resolved —
 * the value it switched on before the manifest — so a `case` a project added
 * for a legacy id (`textarea`, an `xtremax-workflow-button-…` variant) is
 * still reached. An id that no case names gets one more try as its manifest
 * renderer id (`normalizeInterfaceId`), which is how the legacy aliases reach
 * their renderer's case.
 */
function resolveExplicitInterface(
  interfaceId: string,
  options?: Record<string, unknown>,
): InterfaceConfig | null {
  const switchId = RENDERER_ID_BY_REGISTRY_ALIAS.get(interfaceId) ?? interfaceId;
  const rendererId = normalizeInterfaceId(interfaceId);
  return (
    getExplicitInterface(switchId, options) ??
    (rendererId === switchId ? null : getExplicitInterface(rendererId, options))
  );
}

/**
 * Get interface config from explicit meta.interface value
 * Maps DaaS interface IDs to our component types. Callers go through
 * resolveExplicitInterface, which resolves registry and legacy alias ids
 * (`input-tags`, `textarea`, `xtremax-workflow-button`, …), so each case
 * names one renderer id.
 */
function getExplicitInterface(
  interfaceId: string,
  options?: Record<string, unknown>,
): InterfaceConfig | null {
  switch (interfaceId) {
    // Text inputs
    case "input":
      return {
        type: "input",
        props: {
          // No hardcoded `type` here — FormFieldInterface passes `type: field.type`
          // so numeric fields (integer/decimal/...) render as NumberInput.
          // Field options may still override `type` via the spread below.
          ...options,
        },
      };

    // Autocomplete API (fetches suggestions from external API)
    case "input-autocomplete-api":
      return {
        type: "input-autocomplete-api",
        props: {
          url: options?.url as string,
          resultsPath: options?.resultsPath as string,
          textPath: options?.textPath as string,
          valuePath: options?.valuePath as string,
          trigger: (options?.trigger as "debounce" | "throttle") || "throttle",
          rate: (options?.rate as number) || 500,
          ...options,
        },
      };

    // Block Editor (rich block-based content editor)
    case "input-block-editor":
      return {
        type: "input-block-editor",
        props: {
          placeholder: options?.placeholder as string,
          font: (options?.font as string) || "sans-serif",
          ...options,
        },
      };

    // Multiline text / Textarea
    case "input-multiline":
      return {
        type: "input-multiline",
        props: {
          autosize: true,
          minRows: 3,
          maxRows: 10,
          ...options,
        },
      };

    // Code editor
    case "input-code":
      return {
        type: "input-code",
        props: {
          language: (options?.language as string) || "json",
          lineNumber: true,
          ...options,
        },
      };

    // Hash input (server-side hashed values like passwords)
    case "input-hash":
      return {
        type: "input-hash",
        props: {
          placeholder: options?.placeholder as string,
          masked: options?.masked !== false,
          ...options,
        },
      };

    // Rich text HTML (WYSIWYG)
    case "input-rich-text-html":
      return {
        type: "input-rich-text-html",
        props: {
          toolbar: normalizeRichTextToolbar(options?.toolbar as string[] | undefined),
          // DaaS stores font as "font" but RichTextHTML expects "editorFont"
          editorFont: (options?.font as string) || undefined,
          ...omitKeys(options, ['toolbar', 'font']),
        },
      };

    // Rich text Markdown
    case "input-rich-text-md":
      return {
        type: "input-rich-text-md",
        props: {
          toolbar: options?.toolbar,
          ...options,
        },
      };

    // Tags
    case "tags":
      return {
        type: "tags",
        props: {
          presets: (options?.presets as string[]) || [],
          allowCustom: options?.allowCustom !== false,
          ...options,
        },
      };

    // Boolean
    case "boolean":
      return {
        type: "boolean",
        props: {
          ...options,
        },
      };

    // Toggle (boolean with state labels, custom colors and icons)
    case "toggle":
      return {
        type: "toggle",
        props: {
          colorOn: options?.colorOn as string,
          colorOff: options?.colorOff as string,
          labelOn: options?.labelOn as string,
          labelOff: options?.labelOff as string,
          showStateLabels: options?.showStateLabels as boolean,
          ...options,
        },
      };

    // DateTime
    case "datetime":
      return {
        type: "datetime",
        props: {
          type: (options?.type as string) || "datetime",
          ...options,
        },
      };

    // Select dropdown
    case "select-dropdown":
      return {
        type: "select-dropdown",
        props: {
          ...options,
        },
      };

    // Select radio (radio buttons for single selection)
    case "select-radio":
      return {
        type: "select-radio",
        props: {
          choices: options?.choices,
          allowOther: options?.allowOther,
          color: options?.color,
          iconOn: options?.iconOn,
          iconOff: options?.iconOff,
          ...options,
        },
      };

    // Multiple checkbox selection
    case "select-multiple-checkbox":
      return {
        type: "select-multiple-checkbox",
        props: {
          choices: options?.choices,
          allowOther: options?.allowOther as boolean,
          color: options?.color as string,
          itemsShown: options?.itemsShown as number,
          ...options,
        },
      };

    // Multiple dropdown selection
    case "select-multiple-dropdown":
      return {
        type: "select-multiple-dropdown",
        props: {
          choices: options?.choices,
          placeholder: options?.placeholder as string,
          allowOther: options?.allowOther as boolean,
          ...options,
        },
      };

    // Multiple checkbox tree selection
    case "select-multiple-checkbox-tree":
      return {
        type: "select-multiple-checkbox-tree",
        props: {
          choices: options?.choices,
          ...options,
        },
      };

    // Select icon (icon picker)
    case "select-icon":
      return {
        type: "select-icon",
        props: {
          ...options,
        },
      };

    // Select color (color picker)
    case "select-color":
      return {
        type: "select-color",
        props: {
          presetColors: options?.presetColors as string[],
          opacity: options?.opacity as boolean,
          ...options,
        },
      };

    // Slider (numeric range slider)
    case "slider":
      return {
        type: "slider",
        props: {
          minValue: options?.minValue as number,
          maxValue: options?.maxValue as number,
          stepInterval: options?.stepInterval as number,
          alwaysShowValue: options?.alwaysShowValue as boolean,
          ...options,
        },
      };

    // Presentation Divider (visual section separator, no input)
    case "presentation-divider":
      return {
        type: "presentation-divider",
        props: {
          title: options?.title as string,
          icon: options?.icon as string,
          color: options?.color as string,
          inlineTitle: options?.inlineTitle !== false,
          marginTop: options?.marginTop as boolean,
          ...options,
        },
      };

    // Presentation Notice (visual notice/alert, no input)
    case "presentation-notice":
      return {
        type: "presentation-notice",
        props: {
          text: options?.text as string,
          icon: options?.icon as string,
          color: options?.color as string,
          ...options,
        },
      };

    // Many-to-One relationship (select one related item)
    case "select-dropdown-m2o":
      return {
        type: "select-dropdown-m2o",
        props: {
          layout: (options?.selectMode as "dropdown" | "modal") || (options?.layout as "dropdown" | "modal") || "dropdown",
          fields: (options?.fields as string[]) || undefined,
          template: options?.template as string,
          enableCreate: options?.enableCreate !== false,
          enableSelect: options?.enableSelect !== false,
          enableLink: options?.enableLink === true,
          searchable: options?.searchable !== false,
          allowNone: options?.allowNone !== false,
          placeholder: options?.placeholder as string,
          filter: options?.filter as Record<string, unknown>,
          ...options,
        },
      };

    // One-to-Many relationship (display multiple related items)
    case "list-o2m":
      return {
        type: "list-o2m",
        props: {
          layout: (options?.layout as "list" | "table") || "list",
          tableSpacing:
            (options?.tableSpacing as "compact" | "cozy" | "comfortable") ||
            "cozy",
          fields: (options?.fields as string[]) || ["id"],
          template: options?.template as string,
          enableCreate: options?.enableCreate !== false,
          enableSelect: options?.enableSelect !== false,
          enableLink: options?.enableLink === true,
          enableSearchFilter: options?.enableSearchFilter === true,
          limit: (options?.limit as number) || 15,
          sort: options?.sort as string | undefined,
          sortDirection: (options?.sortDirection as "asc" | "desc") || undefined,
          filter: options?.filter as Record<string, unknown>,
          ...options,
        },
      };

    // Many-to-Many relationship (junction table)
    case "list-m2m":
      return {
        type: "list-m2m",
        props: {
          layout: (options?.layout as "list" | "table") || "list",
          tableSpacing:
            (options?.tableSpacing as "compact" | "cozy" | "comfortable") ||
            "cozy",
          fields: (options?.fields as string[]) || ["id"],
          template: options?.template as string,
          enableCreate: options?.enableCreate !== false,
          enableSelect: options?.enableSelect !== false,
          enableLink: options?.enableLink === true,
          enableSearchFilter: options?.enableSearchFilter === true,
          limit: (options?.limit as number) || 15,
          allowDuplicates: options?.allowDuplicates === true,
          junctionFieldLocation:
            (options?.junctionFieldLocation as "top" | "bottom") || "bottom",
          filter: options?.filter as Record<string, unknown>,
          // M2M-specific options from DaaS
          relatedCollection: options?.related_collection as string,
          junctionCollection: options?.junction_collection as string,
          junctionFieldCurrent: options?.junction_field_current as string,
          junctionFieldRelated: options?.junction_field_related as string,
          ...options,
        },
      };

    // Many-to-Any relationship (polymorphic, links to items from multiple collections)
    case "list-m2a":
      return {
        type: "list-m2a",
        props: {
          layout: (options?.layout as "list" | "table") || "list",
          tableSpacing:
            (options?.tableSpacing as "compact" | "cozy" | "comfortable") ||
            "cozy",
          fields: (options?.fields as string[]) || ["id"],
          template: options?.template as string,
          enableCreate: options?.enableCreate !== false,
          enableSelect: options?.enableSelect !== false,
          enableLink: options?.enableLink === true,
          enableSearchFilter: options?.enableSearchFilter === true,
          limit: (options?.limit as number) || 15,
          allowDuplicates: options?.allowDuplicates === true,
          filter: options?.filter as Record<string, unknown>,
          // M2A-specific options
          allowedCollections: (options?.allowed_collections ??
            options?.allowedCollections) as string[],
          ...options,
        },
      };

    // File upload (single file, any type)
    case "file":
      return {
        type: "file",
        props: {
          folder: options?.folder as string,
          accept: options?.accept as string,
          fromUser: options?.fromUser !== false,
          fromUrl: options?.fromUrl !== false,
          fromLibrary: options?.fromLibrary !== false,
          ...options,
        },
      };

    // File image upload (single image file with preview)
    case "file-image":
      return {
        type: "file-image",
        props: {
          folder: options?.folder as string,
          crop: options?.crop !== false,
          width: (options?.width as "auto" | "full" | "fill" | "half") || "auto",
          fromUser: options?.fromUser !== false,
          fromUrl: options?.fromUrl !== false && options?.enableLink !== false,
          fromLibrary: options?.fromLibrary !== false,
          enableCreate: options?.enableCreate !== false,
          enableSelect: options?.enableSelect !== false,
          letterbox: options?.letterbox === true,
          preset: options?.preset as string,
          maxSize: options?.maxSize as number | undefined,
        },
      };

    // Files upload (multiple files)
    case "files": {
      const junctionCollection = options?.junction_collection as string | undefined;
      const junctionFieldCurrent = options?.junction_field_current as string | undefined;
      const junctionFieldRelated = (options?.junction_field_related as string | undefined) ?? 'daas_files_id';
      return {
        type: "files",
        props: {
          folder: options?.folder as string,
          accept: options?.accept as string,
          // File limits (FB-04): the size and count were dropped here, so
          // the interface never saw them and any size uploaded.
          maxSize: options?.maxSize as number | undefined,
          maxFiles: options?.maxFiles as number | undefined,
          libraryScope: options?.libraryScope as 'all' | 'related' | undefined,
          limit: options?.limit as number,
          enableCreate: options?.enableCreate !== false,
          enableSelect: options?.enableSelect !== false,
          ...(junctionCollection && junctionFieldCurrent ? {
            junctionConfig: {
              junctionCollection,
              junctionFieldCurrent,
              junctionFieldRelated,
            },
          } : {}),
        },
      };
    }

    // Collection Item Dropdown (select single item from any collection)
    case "collection-item-dropdown": {
      // Destructure 'collection' out to prevent it from overwriting the parent field's
      // collection prop when spreaded in FormFieldInterface
      const { collection: targetCollection, ...restOptions } = options ?? {};
      return {
        type: "collection-item-dropdown",
        props: {
          selectedCollection: targetCollection as string,
          template: restOptions.template as string,
          filter: restOptions.filter as Record<string, unknown>,
          enableCreate: restOptions.enableCreate !== false,
          enableLink: restOptions.enableLink === true,
          searchable: restOptions.searchable !== false,
          allowNone: restOptions.allowNone !== false,
          placeholder: restOptions.placeholder as string,
          ...restOptions,
        },
      };
    }

    // Map / Geometry interface
    case "map":
      return {
        type: "map",
        props: {
          geometryType: (options?.geometryType as string) || "Point",
          geometryFormat: (options?.geometryFormat as string) || "geojson",
          defaultView: options?.defaultView as Record<string, unknown>,
          basemap: options?.basemap as string,
          ...options,
        },
      };

    // Workflow Button (workflow state transitions)
    // The xtremax workflow interface ids are manifest aliases of this one
    case "workflow-button":
      return {
        type: "workflow-button",
        props: {
          placeholder: options?.placeholder as string,
          alwaysVisible: options?.alwaysVisible !== false,
          workflowField: (options?.workflowField as string) || "status",
          ...options,
        },
      };

    // Group interfaces (layout/presentation - wrap child fields)
    case "group-detail":
      return {
        type: "group-detail",
        props: {
          start: (options?.start as string) || "open",
          headerIcon: options?.headerIcon as string,
          headerColor: options?.headerColor as string,
          badge: options?.badge as string,
          ...options,
        },
      };

    case "group-accordion":
      return {
        type: "group-accordion",
        props: {
          accordionMode: options?.accordionMode !== false,
          start: (options?.start as string) || "closed",
          ...options,
        },
      };

    case "group-raw":
      return {
        type: "group-raw",
        props: {
          ...options,
        },
      };

    // System Token (secure token generation/management)
    case "system-token":
      return {
        type: "system-token",
        props: {
          ...options,
        },
      };

    // Repeating group (form builder): rows of child fields saved as a JSON
    // array; `options.fields` describes the children.
    case "repeater":
      return {
        type: "repeater",
        props: {
          ...options,
        },
      };

    // System Permissions (permission management for policies)
    case "system-permissions":
      return {
        type: "system-permissions",
        props: {
          ...options,
        },
      };

    default:
      return null;
  }
}

/**
 * Get interface config based on database type (fallback)
 */
function getTypeBasedInterface(
  type: string,
  schema: Field["schema"],
  dataType?: string,
): InterfaceConfig {
  // UUID fields
  if (type === "uuid" || dataType?.includes("uuid")) {
    return {
      type: "input",
      props: {
        type: "uuid",
        font: "monospace",
        placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
      },
    };
  }

  // Boolean fields
  if (type === "boolean" || dataType === "boolean") {
    return {
      type: "boolean",
      props: {},
    };
  }

  // JSON/JSONB fields
  if (
    type === "json" ||
    dataType === "json" ||
    dataType === "jsonb" ||
    dataType?.includes("json")
  ) {
    return {
      type: "input-code",
      props: {
        language: "json",
        type: "json",
        lineNumber: true,
      },
    };
  }

  // Timestamp/Date/Time fields
  if (
    type === "timestamp" ||
    type === "datetime" ||
    type === "date" ||
    type === "time" ||
    dataType?.includes("timestamp") ||
    dataType?.includes("date") ||
    dataType?.includes("time")
  ) {
    let dateType: "datetime" | "date" | "time" | "timestamp" = "datetime";

    // Check `timestamp` first: Postgres reports "timestamp with time zone",
    // which contains "time" but not "date" and was misread as a time-only
    // field (only HH:mm:ss shown, parsed from the wrong part of the value).
    if (type === "timestamp" || dataType?.includes("timestamp")) {
      dateType = "timestamp";
    } else if (type === "date" || (dataType?.includes("date") && !dataType?.includes("time"))) {
      dateType = "date";
    } else if (type === "time" || (dataType?.includes("time") && !dataType?.includes("date"))) {
      dateType = "time";
    }

    return {
      type: "datetime",
      props: {
        type: dateType,
        includeSeconds: dataType?.includes("timestamp"),
      },
    };
  }

  // Numeric fields
  if (
    type === "integer" ||
    type === "bigInteger" ||
    type === "float" ||
    type === "decimal" ||
    dataType?.includes("int") ||
    dataType?.includes("numeric") ||
    dataType?.includes("decimal") ||
    dataType?.includes("float") ||
    dataType?.includes("double")
  ) {
    return {
      type: "input",
      props: {
        type:
          type === "bigInteger"
            ? "bigInteger"
            : type === "integer" // NOSONAR: idiomatic tri-state ternary, not confusing nesting
            ? "integer"
            : "float",
        step: dataType?.includes("int") ? 1 : 0.01,
      },
    };
  }

  // Text/Long text fields - use textarea
  if (type === "text" || dataType === "text") {
    return {
      type: "input-multiline",
      props: {
        autosize: true,
        minRows: 3,
        maxRows: 10,
      },
    };
  }

  // String/Character varying (default fallback)
  return {
    type: "input",
    props: {
      type: "string",
      maxLength: schema?.max_length || undefined,
    },
  };
}

/**
 * Options for determining field read-only status
 */
export interface FieldReadOnlyOptions {
  /** Form context (create or edit) */
  context: "create" | "edit";
  /** Primary key value: '+' for new record, actual value for existing record */
  primaryKey?: string | number;
}

/**
 * Determine if a field should be read-only
 * Based on DaaS v-form setPrimaryKeyReadonly logic:
 * - Auto-increment primary keys are read-only in both create and edit
 * - UUID primary keys with special behavior are read-only when editing (primaryKey !== '+')
 * - Fields with generated defaults (UUID, timestamps) are read-only
 *
 * @param field - Field metadata
 * @param contextOrOptions - Either 'create'/'edit' string or FieldReadOnlyOptions object
 */
export function isFieldReadOnly(
  field: Field,
  contextOrOptions: "create" | "edit" | FieldReadOnlyOptions,
): boolean {
  const options: FieldReadOnlyOptions =
    typeof contextOrOptions === "string"
      ? { context: contextOrOptions }
      : contextOrOptions;

  const { context, primaryKey } = options;
  const { schema, meta } = field;

  // Check meta.readonly flag first (explicit readonly from backend/permissions)
  if (meta?.readonly === true) {
    return true;
  }

  // Auto-increment fields are ALWAYS read-only (value is generated by database)
  if (schema?.has_auto_increment) {
    return true;
  }

  // Primary key behavior based on DaaS setPrimaryKeyReadonly logic:
  // Primary keys are read-only when:
  // 1. Editing existing record (primaryKey !== '+' or context === 'edit')
  // 2. AND field has auto-increment OR special includes 'uuid'
  if (schema?.is_primary_key) {
    const isNewRecord = isNewItem(primaryKey) || context === "create";
    const isAutoGenerated =
      schema?.has_auto_increment || meta?.special?.includes("uuid");

    // In edit mode, auto-generated primary keys are always read-only
    if (!isNewRecord && isAutoGenerated) {
      return true;
    }

    // In create mode, auto-increment PKs are read-only (handled above)
    // UUID PKs with generated default are also read-only
    if (isNewRecord && isUUIDAutoGenerated(field)) {
      return true;
    }
  }

  // Fields with generated defaults (UUID, timestamps) are read-only in create mode
  if (context === "create" && hasAutoGeneratedDefault(field)) {
    return true;
  }

  return false;
}

/**
 * Check if a field has an auto-generated UUID default
 * Based on DaaS behavior where UUID primary keys are typically auto-generated
 */
export function isUUIDAutoGenerated(field: Field): boolean {
  const { type, schema, meta } = field;
  const dataType = schema?.data_type?.toLowerCase() || "";
  const isUUID = type === "uuid" || dataType.includes("uuid");

  // UUID primary keys are typically auto-generated (DaaS pattern)
  // Even if default_value is not explicitly set, UUIDs as PKs are generated by the database
  if (isUUID && schema?.is_primary_key) {
    return true;
  }

  // Check if it's a UUID type with explicit generated default
  if (schema?.default_value) {
    const defaultVal = String(schema.default_value).toLowerCase();
    if (
      defaultVal.includes("gen_random_uuid") ||
      defaultVal.includes("uuid_generate") ||
      defaultVal.includes("uuid-ossp") ||
      defaultVal.includes("extensions.uuid")
    ) {
      return true;
    }
  }

  // Check special behavior flags
  if (meta?.special?.includes("uuid")) {
    return true;
  }

  return false;
}

/**
 * Check if a field has any auto-generated default value
 */
export function hasAutoGeneratedDefault(field: Field): boolean {
  const { type, schema, meta } = field;

  // UUID primary keys are auto-generated (even without explicit default_value)
  const dataType = schema?.data_type?.toLowerCase() || "";
  const isUUID = type === "uuid" || dataType.includes("uuid");
  if (isUUID && schema?.is_primary_key) {
    return true;
  }

  if (!schema?.default_value) {
    return false;
  }

  const defaultVal = String(schema.default_value).toLowerCase();

  // Check for database-generated values
  if (
    defaultVal.includes("gen_random_uuid") ||
    defaultVal.includes("uuid_generate") ||
    defaultVal.includes("now()") ||
    defaultVal.includes("current_timestamp") ||
    defaultVal.includes("nextval(") // PostgreSQL sequences
  ) {
    return true;
  }

  // Check special behavior flags for auto-generated values
  const autoGeneratedSpecials = new Set([
    "uuid",
    "date-created",
    "date-updated",
    "user-created",
    "user-updated",
  ]);
  if (meta?.special?.some((s: string) => autoGeneratedSpecials.has(s))) {
    return true;
  }

  return false;
}

/**
 * Get the auto-generation type for display purposes
 */
export function getAutoGenerationType(
  field: Field,
): "auto-increment" | "uuid" | "timestamp" | "user" | null {
  const { schema, meta } = field;

  if (schema?.has_auto_increment) {
    return "auto-increment";
  }

  if (isUUIDAutoGenerated(field)) {
    return "uuid";
  }

  const defaultVal = String(schema?.default_value || "").toLowerCase();
  if (
    defaultVal.includes("now()") ||
    defaultVal.includes("current_timestamp") ||
    meta?.special?.includes("date-created") ||
    meta?.special?.includes("date-updated")
  ) {
    return "timestamp";
  }

  if (
    meta?.special?.includes("user-created") ||
    meta?.special?.includes("user-updated")
  ) {
    return "user";
  }

  return null;
}

/**
 * Get validation rules for a field
 */
export function getFieldValidation(field: Field): {
  required: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  pattern?: string;
} {
  const { schema } = field;

  return {
    required: schema?.is_nullable === false && !schema?.default_value,
    maxLength: schema?.max_length || undefined,
    min: schema?.numeric_precision
      ? -Math.pow(10, schema.numeric_precision)
      : undefined,
    max: schema?.numeric_precision
      ? Math.pow(10, schema.numeric_precision)
      : undefined,
  };
}

/**
 * A `::type` cast suffix. Postgres appends the column's type to a literal
 * default and can chain casts. Type names are not just words: they carry
 * length/precision (`character varying(255)`, `numeric(10,2)`), array
 * dimensions (`text[]`), schema qualification (`public.status_enum`), quoted
 * identifiers (`"MyEnum"`), and multi-word spellings (`timestamp with time
 * zone`). Matching only `[\w\s]` left every other spelling unstripped, so the
 * raw SQL text became the form value.
 */
const SQL_CAST =
  '::\\s*(?:"[^"]*"|[A-Za-z_][A-Za-z0-9_.]*)' + // quoted or (qualified) name
  '(?:\\s+[A-Za-z_][A-Za-z0-9_]*)*' + //            `character varying`, `with time zone`
  '(?:\\s*\\([^()]*\\))?' + //                       `(255)`, `(10,2)`
  '(?:\\s*\\[\\s*\\])*'; //                            `[]`, `[][]`
const SQL_CAST_CHAIN_SUFFIX = new RegExp(`(?:\\s*${SQL_CAST})+\\s*$`);
const SQL_CAST_CHAIN_ONLY = new RegExp(`^(?:\\s*${SQL_CAST})+\\s*$`);

/**
 * Defaults the database evaluates per row. These are keywords, not calls, so
 * they carry no parentheses and a paren test cannot see them; Postgres reports
 * `DEFAULT CURRENT_DATE` as exactly that, and MySQL lower-cases its spelling.
 */
const GENERATED_DEFAULT_KEYWORDS = new Set([
  "current_timestamp",
  "current_date",
  "current_time",
  "current_user",
  "session_user",
  "localtime",
  "localtimestamp",
]);

/**
 * A function call: an identifier immediately followed by `(`. Testing for a
 * bare `(` anywhere also rejected ordinary literals whose *text* contains one
 * (`'Acme (US)'`) and every parameterized cast (`::numeric(10,2)`).
 */
const SQL_FUNCTION_CALL = /[A-Za-z_][A-Za-z0-9_.]*\s*\(/; // NOSONAR: single unbounded quantifier, linear, no nesting

const NUMERIC_FIELD_TYPES = new Set([
  "integer",
  "bigInteger",
  "float",
  "decimal",
  "number",
]);

/**
 * Read a single-quoted SQL literal, or null if the expression is not one.
 *
 * A quoted literal is self-delimiting, which is what makes the rest of the
 * parse safe: once the closing quote is found, a `(` or `::` inside the text
 * cannot be mistaken for syntax, and only what follows the quote is a cast.
 * `''` is SQL's escape for a literal quote and is unescaped here.
 */
function readSqlStringLiteral(expression: string): string | null {
  if (!expression.startsWith("'")) return null;

  let text = "";
  for (let i = 1; i < expression.length; i++) {
    if (expression[i] !== "'") {
      text += expression[i];
      continue;
    }
    if (expression[i + 1] === "'") {
      text += "'";
      i++;
      continue;
    }
    // Closing quote. Anything after it must be cast suffix; if it is an
    // operator or a concatenation this is an expression, not a literal.
    const rest = expression.slice(i + 1).trim();
    if (rest !== "" && !SQL_CAST_CHAIN_ONLY.test(rest)) return null;
    return text;
  }
  return null; // unterminated
}

function isJsonField(field: Field): boolean {
  const dataType = field.schema?.data_type?.toLowerCase() ?? "";
  return field.type === "json" || dataType === "json" || dataType === "jsonb";
}

/**
 * Turn a parsed SQL literal into a form value, directed by the field's own
 * declared type rather than by the shape of the text.
 *
 * Guessing from shape is what turned a varchar default of `007` into the
 * number 7 and left a `jsonb` default as the string "{}".
 */
function coerceDefaultLiteral(text: string, field: Field): unknown {
  if (isJsonField(field)) {
    try {
      return JSON.parse(text);
    } catch {
      return text; // not valid JSON; hand back what was stored
    }
  }

  const type = field.type;

  if (type === "boolean") {
    const token = text.trim().toLowerCase();
    if (token === "true" || token === "t" || token === "1") return true;
    if (token === "false" || token === "f" || token === "0") return false;
    return text;
  }

  if (NUMERIC_FIELD_TYPES.has(type)) {
    const parsed = Number(text);
    if (Number.isNaN(parsed)) return text;
    // An integer past 2^53 does not survive Number; returning the text keeps
    // the value intact instead of silently shifting it by one.
    if (Number.isInteger(parsed) && !Number.isSafeInteger(parsed)) return text;
    return parsed;
  }

  return text;
}

/**
 * Get default value for a field.
 *
 * Returns `undefined` when the column has no usable form default — no default
 * at all, or one the database evaluates per row (`now()`, `gen_random_uuid()`,
 * `CURRENT_DATE`, `NULL`).
 */
export function getFieldDefault(field: Field): unknown {
  const raw = field.schema?.default_value;

  // Only null/undefined mean "no default". `0`, `false` and `''` are real
  // defaults that a falsy test silently dropped, so a column defaulting to
  // false behaved differently from its sibling defaulting to true.
  if (raw === null || raw === undefined) return undefined;

  // Some backends return the default already parsed rather than as SQL text.
  // Stringifying those produced "[object Object]" and turned `[]` into 0.
  if (typeof raw !== "string") return raw;

  const expression = raw.trim();
  if (expression === "") return "";

  const literal = readSqlStringLiteral(expression);
  if (literal !== null) return coerceDefaultLiteral(literal, field);

  // Not a quoted literal: a keyword, a number, or an expression.
  const bare = expression.replace(SQL_CAST_CHAIN_SUFFIX, "").trim();
  if (bare === "") return undefined;

  const token = bare.toLowerCase();
  if (token === "null") return undefined;
  if (GENERATED_DEFAULT_KEYWORDS.has(token)) return undefined;
  if (SQL_FUNCTION_CALL.test(bare)) return undefined;

  if (token === "true") return true;
  if (token === "false") return false;

  if (NUMERIC_FIELD_TYPES.has(field.type)) {
    return coerceDefaultLiteral(bare, field);
  }
  // Unknown/!numeric declared type: only accept a number that survives the
  // round-trip, so `007`, `1e3`, `0x10` and oversized integers stay as written.
  if (bare !== "" && String(Number(bare)) === bare) return Number(bare);

  return bare;
}

/**
 * Build the map of schema-level defaults for a set of fields.
 *
 * Lives here, beside the parser, because it is pure and both the form renderer
 * and the collection form need the same answer; `@buildpad/ui-form` re-exports
 * it for its existing consumers.
 */
export function getDefaultValuesFromFields(
  fields: Field[],
): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  for (const field of fields) {
    const defaultValue = getFieldDefault(field);
    if (defaultValue !== undefined) defaults[field.field] = defaultValue;
  }
  return defaults;
}

/**
 * Format field value for display
 */
export function formatFieldValue(value: unknown, field: Field): string {
  if (value === null || value === undefined) {
    return "";
  }

  const { type, schema } = field;

  // UUID - show shortened version
  if (type === "uuid" && typeof value === "string") {
    return `${value.substring(0, 8)}...`;
  }

  // Boolean - show Yes/No
  if (type === "boolean" || schema?.data_type === "boolean") {
    return value ? "Yes" : "No";
  }

  // JSON - show formatted
  if (
    type === "json" ||
    schema?.data_type === "json" ||
    schema?.data_type === "jsonb"
  ) {
    if (typeof value === "object") {
      return JSON.stringify(value, null, 2);
    }
  }

  // Timestamp/Date - show formatted
  if (
    type === "timestamp" ||
    type === "datetime" ||
    type === "date" ||
    schema?.data_type?.includes("timestamp") ||
    schema?.data_type?.includes("date")
  ) {
    if (typeof value === "string") {
      try {
        return new Date(value).toLocaleString();
      } catch {
        return value;
      }
    }
  }

  // Default - convert to string. `value` can still be an object here when its
  // shape doesn't match the field's declared type (e.g. a relation object on
  // a field typed as a scalar) — stringify it rather than showing the
  // useless literal "[object Object]".
  return typeof value === "object" ? JSON.stringify(value) : String(value); // NOSONAR: object branch is guarded above; Sonar doesn't narrow the ternary's else branch
}

/**
 * Check if a field is a presentation-only field (no data storage)
 * These fields are for visual layout only (dividers, notices, etc.): the
 * manifest's presentation interfaces, `presentation-links` included.
 */
export function isPresentationField(field: Field): boolean {
  return isPresentationInterface(field.meta?.interface);
}

/** `meta.special` values of a relational field with no flat column of its own. */
const NON_FLAT_RELATIONAL_SPECIALS: ReadonlySet<string> = new Set(["m2a", "m2m", "o2m"]);

/**
 * A relational field with no real flat column value, so it cannot be
 * requested as a bare name in a `fields=` fetch (only as a nested embed): an
 * `m2a`/`m2m`/`o2m` special, or an interface with the manifest's
 * `nonFlatRelational` flag (list-o2m/m2m/m2a). Some DaaS backends do not mark
 * these fields with column type `alias`, so the type alone is not reliable.
 * `select-dropdown-m2o` is not one: an M2O field normally backs a real FK
 * column and fetches fine bare. CollectionForm and CollectionList both use it.
 */
export function isNonFlatRelationalField(field: Field): boolean {
  const special = field.meta?.special ?? [];
  return (
    special.some((s) => NON_FLAT_RELATIONAL_SPECIALS.has(s)) ||
    isNonFlatRelationalInterface(field.meta?.interface)
  );
}

/**
 * Converts a snake_case field name to Title Case.
 * Example: "first_name" → "First Name"
 */
export function formatFieldTitle(fieldName: string): string {
  return fieldName
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Resolves the display name for a field based on its translations.
 * Falls back to a title-cased version of the raw field name.
 *
 * @param field  - The field definition from DaaS
 * @param locale - Optional BCP 47 locale string (e.g. "zh-CN")
 */
export function getFieldDisplayName(field: Field, locale?: string): string {
  const translations = field.meta?.translations;

  if (translations && translations.length > 0) {
    if (locale) {
      const lang = locale.toLowerCase();
      // The language without its region ("id" for "id-ID" or "id").
      const primary = (tag: string) => tag.toLowerCase().split(/[-_]/)[0];
      const match =
        translations.find((t) => t.language.toLowerCase() === lang) ??
        translations.find((t) => lang.startsWith(t.language.toLowerCase())) ??
        // A page locale without a region ("id", "en") matches a translation
        // stored with one ("id-ID", "en-US"), and the other way round.
        translations.find((t) => t.translation && primary(t.language) === primary(lang));
      if (match?.translation) return match.translation;
    } else {
      const first = translations.find((t) => t.translation);
      if (first) return first.translation;
    }
  }

  return formatFieldTitle(field.field);
}
