/**
 * Workflow Types
 *
 * TypeScript type definitions for the DaaS workflow domain: the definition (a
 * state machine stored as one `workflow_json` document), its assignment to a
 * collection, the instance that tracks one item, and the instance's transition
 * history. Mirrors the reference admin UI in buildpad-daas
 * (`app/{workflows,workflow-assignments,workflow-instances}`) and the four
 * tables both backends serve (`daas_wf_definition`, `daas_wf_assignment`,
 * `daas_wf_instance`, `daas_wf_history`).
 *
 * Naming. Three older, narrower shapes already use the short names and are
 * left untouched:
 *
 *   - `WorkflowAssignment` (`@buildpad/hooks`, `useWorkflowAssignment`) — a row
 *     read through the Items API, without the joined definition;
 *   - `WorkflowState` / `WorkflowInstance` (`@buildpad/hooks`,
 *     `useWorkflowVersioning`) — the two fields versioning reads;
 *   - `WorkflowDefinition` / `WorkflowState` / `WorkflowCommand` /
 *     `WorkflowAction` / `WorkflowInstance` (`@buildpad/ui-interfaces`,
 *     `workflow-button`) — there `WorkflowDefinition` is the JSON document and
 *     an instance id is a number.
 *
 * So nothing here reuses a short name: a table row is a `…Record`, and a part
 * of the `workflow_json` document is a `WorkflowJson…`.
 */

// ============================================================================
// Collections
// ============================================================================

/** Collection that stores workflow definitions. */
export const WORKFLOW_DEFINITION_COLLECTION = 'daas_wf_definition';

/** Collection that stores the assignment of a workflow to a collection. */
export const WORKFLOW_ASSIGNMENT_COLLECTION = 'daas_wf_assignment';

/** Collection that stores one workflow instance per item (or item version). */
export const WORKFLOW_INSTANCE_COLLECTION = 'daas_wf_instance';

/** Collection that stores an instance's transitions. */
export const WORKFLOW_HISTORY_COLLECTION = 'daas_wf_history';

/**
 * The four workflow collections, as both backends name them in their
 * permission checks. Gate a component on these (`usePermissions().canPerform`)
 * and on nothing else: the API enforces exactly these names, so a gate on any
 * other name hides a page from the users the API would serve.
 */
export const WORKFLOW_COLLECTIONS = {
  definition: WORKFLOW_DEFINITION_COLLECTION,
  assignment: WORKFLOW_ASSIGNMENT_COLLECTION,
  instance: WORKFLOW_INSTANCE_COLLECTION,
  history: WORKFLOW_HISTORY_COLLECTION,
} as const;

/** Name of one of the four workflow collections. */
export type WorkflowCollection = (typeof WORKFLOW_COLLECTIONS)[keyof typeof WORKFLOW_COLLECTIONS];

// ============================================================================
// The workflow_json document
// ============================================================================

/**
 * Parameters handed to the event an action emits. The named keys are the ones
 * the built-in notification action reads; an action may carry any others.
 */
export interface WorkflowActionParameters {
  subject?: string;
  message?: string;
  is_using_template?: boolean;
  template_name?: string;
  body?: string;
  is_using_html?: boolean;
  recipient_users?: string[];
  recipient_policies?: string[];
  [key: string]: unknown;
}

/** Something a command does after its transition: one emitted event. */
export interface WorkflowJsonAction {
  /** Display name */
  name: string;

  /** Event emitted on the transition (e.g. `xtr.item.promote`); may be empty */
  event_name: string;

  /** Parameters passed with the event */
  parameters: WorkflowActionParameters;
}

/**
 * A transition out of a state.
 *
 * Who may run it is `policies` OR `module_access_keys`: a caller holding any
 * listed policy or any listed key passes. A command with neither list is open
 * to every authenticated user, so an editor must never drop a key it has no
 * field for (build edited commands with `buildWorkflowCommand`).
 */
export interface WorkflowJsonCommand {
  /** Command name, unique within its state */
  name: string;

  /** Name of the state the command moves the item to */
  next_state: string;

  /** Events emitted after the transition */
  actions: WorkflowJsonAction[];

  /** IDs of the `daas_policies` allowed to run the command */
  policies: string[];

  /** Module access keys allowed to run the command */
  module_access_keys?: string[];

  /**
   * Whether running the command needs a remark (free text stored on the
   * history row). Absent or false: a remark is optional. Engine only.
   */
  remark_required?: boolean;

  /** Diagram handle the edge leaves its source state from */
  sourceHandle?: string;

  /** Diagram handle the edge enters its target state at */
  targetHandle?: string;
}

/** Where a state sits on the diagram canvas. */
export interface WorkflowStatePosition {
  x: number;
  y: number;
}

/**
 * How timer periods count days: `calendar` (every day, the default) or
 * `working` (skips the non-working weekdays and holidays of a calendar).
 */
export type WorkflowDayCounting = 'calendar' | 'working';

/**
 * A state's timers, in whole days from the moment an instance enters the
 * state. Engine only; computed onto the instance and published by the
 * system-managed "Workflow timers" cron job.
 */
export interface WorkflowStateTimers {
  /** The state is due this many days after entry (`workflow.overdue`). */
  due_days?: number;
  /** A `workflow.due_soon` point this many days before the due date, each. */
  remind_days_before?: number[];
  /** Inactive this many days after the instance last moved (`workflow.inactive`). Optional, off when absent. */
  inactive_days?: number;
  /** Overrides the document's `day_counting` for this state. */
  day_counting?: WorkflowDayCounting;
  /** Overrides the document's `calendar` for this state. */
  calendar?: string;
  [key: string]: unknown;
}

/**
 * The team that owns a state: `role` held at the scope node the item's
 * `scope_field` names (any holder of the role when no scope field). Engine only.
 */
export interface WorkflowStateOwner {
  /** Role id */
  role: string;
  /** Item field holding the scope node */
  scope_field?: string;
  [key: string]: unknown;
}

/** One state of the machine. Its name is its identity. */
export interface WorkflowJsonState {
  /** State name, unique within the workflow */
  name: string;

  /** Transitions out of this state */
  commands: WorkflowJsonCommand[];

  /** Whether reaching this state terminates the instance */
  isEndState: boolean;

  /** Saved diagram position; absent until the state is first dragged */
  position?: WorkflowStatePosition;

  /** Per-state timers; absent: none */
  timers?: WorkflowStateTimers | null;

  /** Owning team; absent: none */
  owner?: WorkflowStateOwner | null;
}

/**
 * The state machine a definition stores in `workflow_json`. Both backends
 * store the document as sent, so keys an editor does not know survive a save
 * as long as the editor spreads the stored objects.
 */
export interface WorkflowJson {
  /** Name of the state a new instance starts in */
  initial_state: string;

  /** Every state of the machine */
  states: WorkflowJsonState[];

  /** How the states' timers count days; absent is `calendar` */
  day_counting?: WorkflowDayCounting;

  /** Working calendar key, with `day_counting: working`; absent is the built-in `default` */
  calendar?: string;
}

// ============================================================================
// Rows
// ============================================================================

/** A `daas_wf_definition` row. */
export interface WorkflowDefinitionRecord {
  id: string;

  /** Display name */
  name: string;

  description?: string | null;

  /**
   * The state machine. Absent when the caller's grant withholds the column —
   * which is not "no states yet": an editor that did not receive the document
   * must not draw an empty one, and must not send one back.
   */
  workflow_json?: WorkflowJson;

  /**
   * Opt-in versioning. False or absent: edits apply live. True:
   * `workflow_json` is the draft and instances run published versions.
   * Absent on a backend without versioning.
   */
  versioned?: boolean;

  /** The published version new instances start on; null when unversioned */
  current_version?: number | null;

  date_created?: string | null;
  date_updated?: string | null;
  user_created?: string | null;
  user_updated?: string | null;
}

/** One published, immutable version of a versioned definition. */
export interface WorkflowVersionRecord {
  id: string;
  workflow: string;
  version: number;
  note: string | null;
  published_at: string;
  published_by: string | null;
  /** Whether new instances start on this version */
  current: boolean;
  /** Live instances pinned to this version */
  running_instances: number;
  /** Present on the single-version read and on a publish */
  workflow_json?: WorkflowJson;
}

/**
 * The definition a row embeds in place of (or beside) its `workflow` key.
 * `workflow_json` is present on a single instance and absent in lists.
 */
export interface WorkflowDefinitionRef {
  id: string;

  /** Definition name; empty when the backend answered the bare id */
  name: string;

  workflow_json?: WorkflowJson;
}

/**
 * An assignment's filter: a DaaS filter object of field conditions. Only an
 * object narrows the items; see `isWorkflowFilterRule`.
 */
export type WorkflowFilterRule = Record<string, unknown>;

/** A `daas_wf_assignment` row: one workflow bound to one collection. */
export interface WorkflowAssignmentRecord {
  id: string;

  /** ID of the assigned definition */
  workflow: string;

  /** Collection whose items get an instance */
  collection: string;

  /**
   * Narrows which items get an instance; `null` means every item. Absent when
   * the caller's grant withholds the column — which is not "no rule", so a
   * form that did not receive it must not send one back.
   */
  filter_rule?: WorkflowFilterRule | null;

  /**
   * The item field the workflow writes the current state into. `null` when
   * none is set (the Engine then warns `WORKFLOW_STATE_FIELD_UNSET` and the
   * item's own status never moves). Absent when the grant withholds it.
   */
  state_field?: string | null;

  /**
   * Not a column: the `meta.warnings` the server answered a create or update
   * with (for example `WORKFLOW_STATE_FIELD_UNSET`). Set by
   * `useWorkflowAssignments().createAssignment` / `updateAssignment` only.
   */
  warnings?: WorkflowServerWarning[];

  date_created?: string | null;
  date_updated?: string | null;
  user_created?: string | null;
  user_updated?: string | null;

  /**
   * The assigned definition's id and name. `null` or absent when the caller's
   * grant withholds the definition; show `workflow` instead.
   */
  workflow_definition?: WorkflowDefinitionRef | null;
}

/** A `daas_wf_instance` row: where one item (or item version) is in its workflow. */
export interface WorkflowInstanceRecord {
  id: string;

  /**
   * The instance's definition, embedded in place of the `workflow` key. `null`
   * when the caller's grant withholds the definition.
   */
  workflow: WorkflowDefinitionRef | null;

  /** Name of the state the item is in */
  current_state: string;

  /** Collection of the tracked item */
  collection: string;

  /** Primary key of the tracked item, as text */
  item_id: string;

  /** Whether the instance has reached an end state */
  terminated: boolean;

  /** Version the instance governs; `null` when it governs the item itself */
  version_key: string | null;

  /** Published definition version the instance runs; null/absent runs the live document */
  definition_version?: number | null;

  /** When the current state is due; null/absent when it has no due period */
  due_at?: string | null;
  /** The earliest reminder point not yet published */
  next_reminder_at?: string | null;
  /** When the instance counts as inactive in its current state */
  inactive_at?: string | null;

  /** Role id of the current state's owning team */
  owner_role?: string | null;
  /** Scope node (uri_path) the owning role is held at; '' is the root */
  owner_scope?: string | null;
  /** The instance assignee (a user id); null when unassigned */
  assignee?: string | null;
  /** When the current assignee was set */
  assigned_at?: string | null;

  date_created?: string | null;
  date_updated?: string | null;
  user_created?: string | null;
  user_updated?: string | null;
}

/** A `daas_wf_history` row: one transition of an instance. */
export interface WorkflowHistoryRecord {
  id: string;

  /** ID of the instance that moved */
  instance_id: string;

  /** Name of the command that ran */
  command: string;

  from_state: string;
  to_state: string;

  /** ID of the user who ran the command */
  transitioned_by: string;

  transitioned_date: string;

  /** Free text sent with the transition; null/absent when none */
  remark?: string | null;

  /** `transition` (absent on older rows), or an assignee change */
  kind?: 'transition' | 'claim' | 'release' | 'assign';
  assignee_from?: string | null;
  assignee_to?: string | null;

  date_created?: string | null;
  date_updated?: string | null;
  user_created?: string | null;
  user_updated?: string | null;
}

// ============================================================================
// Inputs
// ============================================================================

/** Body of a definition create. */
export interface WorkflowDefinitionInput {
  name: string;
  description?: string | null;
  workflow_json: WorkflowJson;
  /** Opt-in versioning (Engine only); leave out to keep the default */
  versioned?: boolean;
}

/** Body of a definition update: only the keys to change. */
export type WorkflowDefinitionUpdate = Partial<WorkflowDefinitionInput>;

/** Body of an assignment create. */
export interface WorkflowAssignmentInput {
  /** ID of the definition to assign */
  workflow: string;

  collection: string;

  /** `null` (or absent) assigns the workflow to every item of the collection */
  filter_rule?: WorkflowFilterRule | null;

  /**
   * Item field the workflow writes the current state into. `null` (or `''`)
   * clears it on an update; the Engine refuses a name that is no column of
   * the collection.
   */
  state_field?: string | null;
}

/** One of the `meta.warnings` a DaaS answer carries. */
export interface WorkflowServerWarning {
  code: string;
  message: string;
  param?: string;
}

/**
 * Body of an assignment update: only the keys to change. `filter_rule: null`
 * clears the rule; leaving the key out keeps it.
 */
export type WorkflowAssignmentUpdate = Partial<WorkflowAssignmentInput>;

// ============================================================================
// Lists
// ============================================================================

/** Parameters of a workflow list request. */
export interface WorkflowListParams {
  /** Page number (1-indexed). Default: 1. */
  page?: number;

  /** Items per page. Default: 25. */
  limit?: number;

  /** Free-text search; the searched columns differ per resource. */
  search?: string;

  /** Only rows of this workflow definition (instances list: Engine `workflow_id`). */
  workflowId?: string;

  /** Only instances of this collection (instances list: Engine `filter[collection]`). */
  collection?: string;

  /** Only instances of this item (instances list: Engine `filter[item_id]`). */
  itemId?: string | number;
}

/** One page of a workflow list. */
export interface WorkflowListResult<T> {
  /** Rows of this page */
  items: T[];

  /** Rows matching the request across all pages */
  total: number;

  /** Number of pages, at least 1 */
  totalPages: number;

  /** Page that was served (1-indexed) */
  page: number;

  /** Page size that was served; smaller than the request when the backend caps it */
  limit: number;
}

// ============================================================================
// Engine-only workflow surfaces (SG Enable)
// ============================================================================

/** A command the caller may run now on an instance. */
export interface WorkflowAvailableCommand {
  name: string;
  next_state: string;
  remark_required: boolean;
}

/** An inbox entry: an instance, with `item` when record fields were asked. */
export interface WorkflowInboxEntry extends WorkflowInstanceRecord {
  item?: Record<string, unknown> | null;
}

/** Parameters of an inbox request. */
export interface WorkflowInboxParams {
  /** `mine` (default): mine plus my teams' unassigned; `team`: all of my teams' */
  view?: 'mine' | 'team';
  workflow_id?: string;
  state?: string;
  collection?: string;
  /** Record fields to add as `item` */
  fields?: string[];
  page?: number;
  limit?: number;
}

/** Outcome of a bulk reassign. */
export interface WorkflowReassignResult {
  reassigned: string[];
  unchanged: string[];
  skipped: { id: string; reason: string }[];
}

/** Filter of a bulk reassign: at least one member. */
export interface WorkflowReassignFilter {
  assignee?: string;
  role?: string;
  scope?: string;
  state?: string;
  workflow?: string;
}

/** A holiday of a working calendar. */
export interface WorkflowCalendarHoliday {
  /** YYYY-MM-DD */
  date: string;
  name: string;
}

/** A tenant's working calendar. */
export interface WorkflowCalendarRecord {
  id: string;
  key: string;
  name: string | null;
  timezone: string;
  /** ISO weekdays that count (1 = Monday .. 7 = Sunday) */
  working_days: number[];
  holidays: WorkflowCalendarHoliday[];
  date_created?: string | null;
  date_updated?: string | null;
}

/** Body of a calendar create or update (update: `key` cannot change). */
export interface WorkflowCalendarInput {
  key?: string;
  name?: string | null;
  timezone?: string;
  working_days?: number[];
  holidays?: WorkflowCalendarHoliday[];
}

/** Request of a due-date preview. */
export interface WorkflowDuePreviewRequest {
  /** RFC 3339 date-time or YYYY-MM-DD */
  from: string;
  days: number;
  day_counting?: WorkflowDayCounting;
  calendar?: string;
}

/** Answer of a due-date preview. */
export interface WorkflowDuePreviewResult {
  from: string;
  days: number;
  day_counting: WorkflowDayCounting;
  calendar: string | null;
  due_at: string;
  skipped_dates: string[];
}
