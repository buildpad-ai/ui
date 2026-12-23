/**
 * `workflows.engine` — strings of the Engine-only workflow surfaces (SG Enable
 * Community Living System): published versions and the Publish dialog, day
 * counting and working calendars, a state's owning team and timers, a
 * command's "remark required", the instance's actions, remark dialog,
 * assignment and timers cards, the Inbox, and the Working calendars screen
 * with its due-date preview.
 *
 * Kept in its own file so the reference strings of `workflows.ts` stay as
 * shipped. Keep the defaults and the Indonesian catalog in step.
 *
 * Placeholders in `{braces}` are interpolated; keep them, translate the rest.
 */

export interface WorkflowsEngineTranslations {
  versioning: {
    title: string;
    versionedLabel: string;
    versionedDescription: string;
    /** Shown once the switch is on and nothing was published yet */
    firstPublishHint: string;
    currentVersion: string;
    notPublished: string;
    /** "v{version}" */
    versionLabel: string;
    draftNote: string;
    publish: string;
    saveFirst: string;
    currentBadge: string;
    empty: string;
    /** "Failed to load versions — {error}" */
    loadError: string;
    columns: {
      version: string;
      published: string;
      note: string;
      running: string;
    };
  };
  publishModal: {
    /** "Publish version {version}" */
    title: string;
    checksTitle: string;
    checksPassed: string;
    note: string;
    notePlaceholder: string;
    publish: string;
    /** "Version {version} published" */
    published: string;
    failed: string;
    problems: {
      noStates: string;
      duplicateState: string;
      initialNotState: string;
      nextStateMissing: string;
      duplicateCommand: string;
      invalidTimers: string;
    };
  };
  timing: {
    title: string;
    dayCounting: string;
    dayCountingDescription: string;
    calendarDays: string;
    workingDays: string;
    calendar: string;
    defaultCalendar: string;
    calendarsUnavailable: string;
    /** The State dialog's "use the workflow's setting" option */
    inherit: string;
  };
  stateModal: {
    ownerSection: string;
    ownerRole: string;
    ownerRoleDescription: string;
    ownerRolePlaceholder: string;
    rolesUnavailable: string;
    scopeField: string;
    scopeFieldDescription: string;
    timersSection: string;
    dueDays: string;
    dueDaysDescription: string;
    remindDays: string;
    remindDaysDescription: string;
    remindDaysPlaceholder: string;
    inactiveDays: string;
    inactiveDaysDescription: string;
    dayCounting: string;
    calendar: string;
    validation: {
      periodOutOfRange: string;
      reminderNeedsDue: string;
      reminderNotBeforeDue: string;
      remindersInvalid: string;
    };
  };
  commandModal: {
    remarkRequired: string;
    remarkRequiredDescription: string;
  };
  instance: {
    commandsTitle: string;
    commandsEmpty: string;
    /** "Failed to load the actions — {error}" */
    commandsError: string;
    remarkLabel: string;
    remarkPlaceholder: string;
    remarkRequiredHint: string;
    remarkOptionalHint: string;
    remarkMissing: string;
    /** "{command}: {from} → {to}" */
    remarkModalTitle: string;
    confirm: string;
    /** "Moved to {state}" */
    transitioned: string;
    transitionFailed: string;
    definitionVersion: string;
    liveDocument: string;
    history: {
      remark: string;
      kinds: {
        transition: string;
        claim: string;
        release: string;
        assign: string;
      };
      nobody: string;
    };
    assignee: {
      title: string;
      owningRole: string;
      /** Shown when the owning role cannot be read (never its id) */
      owningRoleUnknown: string;
      owningScope: string;
      root: string;
      anyScope: string;
      assignee: string;
      assignedAt: string;
      unassigned: string;
      me: string;
      noTeam: string;
      claim: string;
      release: string;
      assign: string;
      assignTitle: string;
      assignTo: string;
      assignToPlaceholder: string;
      assignToDescription: string;
      usersUnavailable: string;
      unassign: string;
      claimed: string;
      released: string;
      assigned: string;
      failed: string;
    };
    timers: {
      title: string;
      dueAt: string;
      nextReminderAt: string;
      inactiveAt: string;
      none: string;
      status: {
        onTrack: string;
        dueSoon: string;
        overdue: string;
      };
    };
  };
  inbox: {
    title: string;
    subtitle: string;
    viewMine: string;
    viewTeam: string;
    columns: {
      workflow: string;
      state: string;
      record: string;
      assignee: string;
      due: string;
      waiting: string;
    };
    empty: string;
    emptyTeam: string;
    /** "Failed to load the inbox — {error}" */
    loadError: string;
    unavailable: string;
    claim: string;
    claimed: string;
    claimFailed: string;
    refresh: string;
    noDue: string;
    /** "{days} d" */
    age: string;
    /** "{collection} · {id}" */
    record: string;
    /** Filters (WorkflowInbox `showFilters`) */
    filters: { state: string; workflow: string; collection: string; any: string };
    /** Bulk reassign (WorkflowInbox `enableBulkReassign`) */
    bulk: {
      selectRow: string;
      selectAll: string;
      /** "{count} selected" */
      selected: string;
      open: string;
      title: string;
      modeSelected: string;
      modeMatching: string;
      /** Explains "matching": the current state/workflow filters plus the from-assignee */
      matchingDescription: string;
      fromAssignee: string;
      toAssignee: string;
      toAssigneeDescription: string;
      needFilter: string;
      /** Shown in "matching" mode while a collection filter is set: the bulk endpoint cannot narrow by collection */
      collectionBlocksMatching: string;
      submit: string;
      cancel: string;
      /** "{reassigned} reassigned, {unchanged} unchanged, {skipped} skipped" */
      result: string;
      failed: string;
    };
  };
  calendars: {
    title: string;
    subtitle: string;
    add: string;
    builtIn: string;
    defaultName: string;
    defaultDescription: string;
    columns: {
      key: string;
      name: string;
      timezone: string;
      workingDays: string;
      holidays: string;
    };
    /** "{count} holiday(s)" */
    holidayCount: string;
    edit: string;
    delete: string;
    empty: string;
    /** "Failed to load calendars — {error}" */
    loadError: string;
    accessDenied: string;
    unavailable: string;
    weekdays: {
      1: string;
      2: string;
      3: string;
      4: string;
      5: string;
      6: string;
      7: string;
    };
    modal: {
      titleAdd: string;
      /** "Edit calendar {key}" */
      titleEdit: string;
      key: string;
      keyDescription: string;
      name: string;
      timezone: string;
      timezoneDescription: string;
      workingDays: string;
      holidays: string;
      holidayDate: string;
      holidayName: string;
      addHoliday: string;
      removeHoliday: string;
      noHolidays: string;
    };
    validation: {
      keyRequired: string;
      keyInvalid: string;
      keyReserved: string;
      noWorkingDay: string;
      holidayDateInvalid: string;
      holidayNameRequired: string;
      holidayDuplicate: string;
    };
    notifications: {
      created: string;
      updated: string;
      deleted: string;
      saveFailed: string;
      deleteFailed: string;
    };
    deleteModal: {
      title: string;
      /** "Delete calendar \"{key}\"? …" */
      description: string;
    };
    preview: {
      title: string;
      description: string;
      from: string;
      days: string;
      run: string;
      dueAt: string;
      skipped: string;
      noneSkipped: string;
      failed: string;
    };
  };
}

export const workflowsEngineDefaults: WorkflowsEngineTranslations = {
  versioning: {
    title: 'Versions',
    versionedLabel: 'Versioned',
    versionedDescription:
      'Publish numbered, immutable versions. Running instances keep their version; new instances start on the current one. Off: edits apply to every instance at once.',
    firstPublishHint: 'Save, then publish version 1. Running instances are attached to version 1.',
    currentVersion: 'Current version',
    notPublished: 'Not published yet',
    versionLabel: 'v{version}',
    draftNote: 'You are editing the draft. Publish it to make it the version new instances start on.',
    publish: 'Publish',
    saveFirst: 'Save your changes before publishing.',
    currentBadge: 'Current',
    empty: 'No version published yet.',
    loadError: 'Failed to load versions — {error}',
    columns: {
      version: 'Version',
      published: 'Published',
      note: 'Note',
      running: 'Running',
    },
  },
  publishModal: {
    title: 'Publish version {version}',
    checksTitle: 'Checks',
    checksPassed: 'The draft is a closed state machine: every state, command and timer reads.',
    note: 'Note',
    notePlaceholder: 'What changed in this version',
    publish: 'Publish',
    published: 'Version {version} published',
    failed: 'Publish failed',
    problems: {
      noStates: 'The workflow has no states.',
      duplicateState: 'State "{state}" is listed twice.',
      initialNotState: 'The initial state "{state}" is not a state.',
      nextStateMissing: 'Command "{command}" of "{state}" leads to "{target}", which is not a state.',
      duplicateCommand: 'State "{state}" has two commands named "{command}".',
      invalidTimers: 'The timers of "{state}" are not valid.',
    },
  },
  timing: {
    title: 'Timers',
    dayCounting: 'Day counting',
    dayCountingDescription: 'How due, reminder and inactivity periods count days.',
    calendarDays: 'Calendar days (every day counts)',
    workingDays: 'Working days (skip non-working days and holidays)',
    calendar: 'Working calendar',
    defaultCalendar: 'Default (Monday to Friday, no holidays)',
    calendarsUnavailable: 'The calendar list could not be read. Type a calendar key.',
    inherit: 'As the workflow',
  },
  stateModal: {
    ownerSection: 'Owning team',
    ownerRole: 'Owning role',
    ownerRoleDescription:
      "Who owns the record while it is in this state: the people holding this role for the record's team (its scope node, or a parent of it). They see it in their team inbox and can claim it.",
    ownerRolePlaceholder: 'No owning team',
    rolesUnavailable: 'The role list could not be read. Paste a role id.',
    scopeField: 'Scope field',
    scopeFieldDescription:
      'The column on the record that says which team (scope node, e.g. /sg/hq/finance) it belongs to. The owners are the role holders at that node or above it. Leave empty: everyone holding the role, wherever they sit.',
    timersSection: 'Timers',
    dueDays: 'Due after (days)',
    dueDaysDescription: 'Counted from entering the state.',
    remindDays: 'Reminders (days before due)',
    remindDaysDescription: 'One "due soon" event at each point.',
    remindDaysPlaceholder: 'e.g. 3, 1',
    inactiveDays: 'Inactive after (days)',
    inactiveDaysDescription: 'Optional; off when empty.',
    dayCounting: 'Day counting',
    calendar: 'Working calendar',
    validation: {
      periodOutOfRange: 'Each period is a whole number of days from 0 to 3650.',
      reminderNeedsDue: 'Reminders need a due period.',
      reminderNotBeforeDue: 'Every reminder must be fewer days than the due period.',
      remindersInvalid: 'Reminders are whole numbers of days, separated by commas.',
    },
  },
  commandModal: {
    remarkRequired: 'Remark required',
    remarkRequiredDescription: 'The user must enter a remark to run this command. The remark is kept in the history.',
  },
  instance: {
    commandsTitle: 'Actions',
    commandsEmpty: 'There is nothing you can do on this instance now.',
    commandsError: 'Failed to load the actions — {error}',
    remarkLabel: 'Remark',
    remarkPlaceholder: 'Add a remark',
    remarkRequiredHint: 'A remark is required for this action.',
    remarkOptionalHint: 'Optional. Kept in the history.',
    remarkMissing: 'Enter a remark.',
    remarkModalTitle: '{command}: {from} → {to}',
    confirm: 'Confirm',
    transitioned: 'Moved to {state}',
    transitionFailed: 'The action failed',
    definitionVersion: 'Definition Version',
    liveDocument: 'Live (unversioned)',
    history: {
      remark: 'Remark',
      kinds: {
        transition: 'Transition',
        claim: 'Claimed',
        release: 'Released',
        assign: 'Assigned',
      },
      nobody: 'Nobody',
    },
    assignee: {
      title: 'Assignment',
      owningRole: 'Owning Role',
      owningRoleUnknown: 'Owning team',
      owningScope: 'Scope',
      root: 'Root',
      anyScope: 'Any scope',
      assignee: 'Assignee',
      assignedAt: 'Assigned',
      unassigned: 'Unassigned',
      me: 'You',
      noTeam: 'The current state has no owning team.',
      claim: 'Claim',
      release: 'Release',
      assign: 'Assign',
      assignTitle: 'Assign instance',
      assignTo: 'Assign to',
      assignToPlaceholder: 'Choose a team member',
      assignToDescription: 'Only members of the owning team can be assigned.',
      usersUnavailable: 'The user list could not be read. Paste a user id.',
      unassign: 'Unassign',
      claimed: 'Claimed',
      released: 'Released',
      assigned: 'Assigned',
      failed: 'The change failed',
    },
    timers: {
      title: 'Timers',
      dueAt: 'Due',
      nextReminderAt: 'Next Reminder',
      inactiveAt: 'Inactive At',
      none: 'The current state has no timers.',
      status: {
        onTrack: 'On track',
        dueSoon: 'Due soon',
        overdue: 'Overdue',
      },
    },
  },
  inbox: {
    title: 'Inbox',
    subtitle: "Your work and your teams' unassigned work, soonest due first.",
    viewMine: 'My work',
    viewTeam: 'My teams',
    columns: {
      workflow: 'Workflow',
      state: 'State',
      record: 'Record',
      assignee: 'Assignee',
      due: 'Due',
      waiting: 'Waiting',
    },
    empty: 'Nothing in your inbox.',
    emptyTeam: 'Your teams have no open work.',
    loadError: 'Failed to load the inbox — {error}',
    unavailable: 'The inbox needs the Engine backend.',
    claim: 'Claim',
    claimed: 'Claimed',
    claimFailed: 'Claim failed',
    refresh: 'Refresh',
    noDue: 'No due date',
    age: '{days} d',
    record: '{collection} · {id}',
    filters: { state: 'State', workflow: 'Workflow', collection: 'Collection', any: 'Any' },
    bulk: {
      selectRow: 'Select row',
      selectAll: 'Select all rows',
      selected: '{count} selected',
      open: 'Reassign…',
      title: 'Reassign work',
      modeSelected: 'Selected rows',
      modeMatching: 'All matching',
      matchingDescription:
        'Every live instance matching the state and workflow filters above and the current assignee below (at least one). The Engine checks each instance like a single assign.',
      fromAssignee: 'Current assignee',
      toAssignee: 'New assignee',
      toAssigneeDescription: 'Leave empty to unassign.',
      needFilter: 'Set a state or workflow filter, or a current assignee.',
      collectionBlocksMatching:
        'All matching cannot be limited to one collection: it would also move instances of other collections. Clear the collection filter, or select the rows instead.',
      submit: 'Reassign',
      cancel: 'Cancel',
      result: '{reassigned} reassigned, {unchanged} unchanged, {skipped} skipped',
      failed: 'Reassign failed',
    },
  },
  calendars: {
    title: 'Working Calendars',
    subtitle: 'Working weeks and holidays for workflows that count working days.',
    add: 'Add Calendar',
    builtIn: 'Built-in',
    defaultName: 'Default',
    defaultDescription: 'Monday to Friday, UTC, no holidays. Used when a workflow names no calendar.',
    columns: {
      key: 'Key',
      name: 'Name',
      timezone: 'Time Zone',
      workingDays: 'Working Days',
      holidays: 'Holidays',
    },
    holidayCount: '{count} holidays',
    edit: 'Edit',
    delete: 'Delete',
    empty: 'No calendars yet. Workflows that count working days use the built-in default.',
    loadError: 'Failed to load calendars — {error}',
    accessDenied: 'Only administrators can manage working calendars.',
    unavailable: 'Working calendars need the Engine backend.',
    weekdays: {
      1: 'Mon',
      2: 'Tue',
      3: 'Wed',
      4: 'Thu',
      5: 'Fri',
      6: 'Sat',
      7: 'Sun',
    },
    modal: {
      titleAdd: 'Add Calendar',
      titleEdit: 'Edit Calendar {key}',
      key: 'Key',
      keyDescription: 'Lowercase letters, digits, - and _. Cannot change later.',
      name: 'Name',
      timezone: 'Time zone',
      timezoneDescription: 'IANA time zone, e.g. Asia/Singapore.',
      workingDays: 'Working days',
      holidays: 'Holidays',
      holidayDate: 'Date',
      holidayName: 'Name',
      addHoliday: 'Add holiday',
      removeHoliday: 'Remove holiday',
      noHolidays: 'No holidays.',
    },
    validation: {
      keyRequired: 'Key is required.',
      keyInvalid: 'Use lowercase letters, digits, - and _ (at most 64).',
      keyReserved: '"default" is the built-in calendar.',
      noWorkingDay: 'Choose at least one working day.',
      holidayDateInvalid: 'Every holiday needs a date.',
      holidayNameRequired: 'Every holiday needs a name.',
      holidayDuplicate: 'A date is listed twice.',
    },
    notifications: {
      created: 'Calendar created',
      updated: 'Calendar updated',
      deleted: 'Calendar deleted',
      saveFailed: 'Failed to save the calendar',
      deleteFailed: 'Failed to delete the calendar',
    },
    deleteModal: {
      title: 'Delete Calendar',
      description: 'Delete calendar "{key}"? A calendar that a workflow still names cannot be deleted.',
    },
    preview: {
      title: 'Due-date Preview',
      description: 'From a date, add a number of days, counted exactly as workflow timers count them.',
      from: 'From',
      days: 'Days',
      run: 'Preview',
      dueAt: 'Due',
      skipped: 'Skipped dates',
      noneSkipped: 'No dates skipped.',
      failed: 'Preview failed',
    },
  },
};

export const workflowsEngineId: WorkflowsEngineTranslations = {
  versioning: {
    title: 'Versi',
    versionedLabel: 'Berversi',
    versionedDescription:
      'Terbitkan versi bernomor yang tidak dapat diubah. Instans yang berjalan tetap pada versinya; instans baru dimulai pada versi terkini. Mati: perubahan langsung berlaku untuk semua instans.',
    firstPublishHint: 'Simpan, lalu terbitkan versi 1. Instans yang berjalan dilekatkan ke versi 1.',
    currentVersion: 'Versi terkini',
    notPublished: 'Belum diterbitkan',
    versionLabel: 'v{version}',
    draftNote: 'Anda sedang menyunting draf. Terbitkan agar menjadi versi untuk instans baru.',
    publish: 'Terbitkan',
    saveFirst: 'Simpan perubahan Anda sebelum menerbitkan.',
    currentBadge: 'Terkini',
    empty: 'Belum ada versi yang diterbitkan.',
    loadError: 'Gagal memuat versi — {error}',
    columns: {
      version: 'Versi',
      published: 'Diterbitkan',
      note: 'Catatan',
      running: 'Berjalan',
    },
  },
  publishModal: {
    title: 'Terbitkan versi {version}',
    checksTitle: 'Pemeriksaan',
    checksPassed: 'Draf adalah mesin status tertutup: setiap status, perintah, dan pewaktu terbaca.',
    note: 'Catatan',
    notePlaceholder: 'Apa yang berubah di versi ini',
    publish: 'Terbitkan',
    published: 'Versi {version} diterbitkan',
    failed: 'Gagal menerbitkan',
    problems: {
      noStates: 'Alur kerja tidak memiliki status.',
      duplicateState: 'Status "{state}" tercantum dua kali.',
      initialNotState: 'Status awal "{state}" bukan sebuah status.',
      nextStateMissing: 'Perintah "{command}" dari "{state}" menuju "{target}", yang bukan sebuah status.',
      duplicateCommand: 'Status "{state}" memiliki dua perintah bernama "{command}".',
      invalidTimers: 'Pewaktu "{state}" tidak valid.',
    },
  },
  timing: {
    title: 'Pewaktu',
    dayCounting: 'Penghitungan hari',
    dayCountingDescription: 'Cara periode jatuh tempo, pengingat, dan tidak aktif menghitung hari.',
    calendarDays: 'Hari kalender (setiap hari dihitung)',
    workingDays: 'Hari kerja (lewati hari libur dan hari tidak bekerja)',
    calendar: 'Kalender kerja',
    defaultCalendar: 'Bawaan (Senin sampai Jumat, tanpa hari libur)',
    calendarsUnavailable: 'Daftar kalender tidak dapat dibaca. Ketik kunci kalender.',
    inherit: 'Sesuai alur kerja',
  },
  stateModal: {
    ownerSection: 'Tim pemilik',
    ownerRole: 'Peran pemilik',
    ownerRoleDescription:
      'Siapa pemilik rekaman selama berada di status ini: pemegang peran ini untuk tim rekaman (node cakupannya, atau induknya). Mereka melihatnya di kotak masuk tim dan dapat mengambilnya.',
    ownerRolePlaceholder: 'Tanpa tim pemilik',
    rolesUnavailable: 'Daftar peran tidak dapat dibaca. Tempel ID peran.',
    scopeField: 'Bidang cakupan',
    scopeFieldDescription:
      'Kolom pada rekaman yang menyatakan tim (node cakupan, mis. /sg/hq/finance) pemiliknya. Pemilik adalah pemegang peran pada node itu atau di atasnya. Kosongkan: semua pemegang peran, di mana pun posisinya.',
    timersSection: 'Pewaktu',
    dueDays: 'Jatuh tempo setelah (hari)',
    dueDaysDescription: 'Dihitung sejak memasuki status.',
    remindDays: 'Pengingat (hari sebelum jatuh tempo)',
    remindDaysDescription: 'Satu peristiwa "segera jatuh tempo" di setiap titik.',
    remindDaysPlaceholder: 'mis. 3, 1',
    inactiveDays: 'Tidak aktif setelah (hari)',
    inactiveDaysDescription: 'Opsional; mati bila kosong.',
    dayCounting: 'Penghitungan hari',
    calendar: 'Kalender kerja',
    validation: {
      periodOutOfRange: 'Setiap periode berupa bilangan bulat hari dari 0 sampai 3650.',
      reminderNeedsDue: 'Pengingat memerlukan periode jatuh tempo.',
      reminderNotBeforeDue: 'Setiap pengingat harus kurang dari periode jatuh tempo.',
      remindersInvalid: 'Pengingat berupa bilangan bulat hari, dipisahkan koma.',
    },
  },
  commandModal: {
    remarkRequired: 'Wajib catatan',
    remarkRequiredDescription: 'Pengguna harus mengisi catatan untuk menjalankan perintah ini. Catatan disimpan di riwayat.',
  },
  instance: {
    commandsTitle: 'Tindakan',
    commandsEmpty: 'Tidak ada yang dapat Anda lakukan pada instans ini sekarang.',
    commandsError: 'Gagal memuat tindakan — {error}',
    remarkLabel: 'Catatan',
    remarkPlaceholder: 'Tambahkan catatan',
    remarkRequiredHint: 'Tindakan ini memerlukan catatan.',
    remarkOptionalHint: 'Opsional. Disimpan di riwayat.',
    remarkMissing: 'Isi catatan.',
    remarkModalTitle: '{command}: {from} → {to}',
    confirm: 'Konfirmasi',
    transitioned: 'Dipindahkan ke {state}',
    transitionFailed: 'Tindakan gagal',
    definitionVersion: 'Versi Definisi',
    liveDocument: 'Langsung (tanpa versi)',
    history: {
      remark: 'Catatan',
      kinds: {
        transition: 'Transisi',
        claim: 'Diklaim',
        release: 'Dilepas',
        assign: 'Ditugaskan',
      },
      nobody: 'Tidak ada',
    },
    assignee: {
      title: 'Penugasan',
      owningRole: 'Peran Pemilik',
      owningRoleUnknown: 'Tim pemilik',
      owningScope: 'Cakupan',
      root: 'Akar',
      anyScope: 'Cakupan mana pun',
      assignee: 'Penerima Tugas',
      assignedAt: 'Ditugaskan',
      unassigned: 'Belum ditugaskan',
      me: 'Anda',
      noTeam: 'Status saat ini tidak memiliki tim pemilik.',
      claim: 'Klaim',
      release: 'Lepas',
      assign: 'Tugaskan',
      assignTitle: 'Tugaskan instans',
      assignTo: 'Tugaskan ke',
      assignToPlaceholder: 'Pilih anggota tim',
      assignToDescription: 'Hanya anggota tim pemilik yang dapat ditugaskan.',
      usersUnavailable: 'Daftar pengguna tidak dapat dibaca. Tempel ID pengguna.',
      unassign: 'Batalkan penugasan',
      claimed: 'Diklaim',
      released: 'Dilepas',
      assigned: 'Ditugaskan',
      failed: 'Perubahan gagal',
    },
    timers: {
      title: 'Pewaktu',
      dueAt: 'Jatuh Tempo',
      nextReminderAt: 'Pengingat Berikutnya',
      inactiveAt: 'Tidak Aktif Pada',
      none: 'Status saat ini tidak memiliki pewaktu.',
      status: {
        onTrack: 'Sesuai jadwal',
        dueSoon: 'Segera jatuh tempo',
        overdue: 'Lewat jatuh tempo',
      },
    },
  },
  inbox: {
    title: 'Kotak Masuk',
    subtitle: 'Pekerjaan Anda dan pekerjaan tim Anda yang belum ditugaskan, jatuh tempo terdekat lebih dulu.',
    viewMine: 'Pekerjaan saya',
    viewTeam: 'Tim saya',
    columns: {
      workflow: 'Alur Kerja',
      state: 'Status',
      record: 'Rekaman',
      assignee: 'Penerima Tugas',
      due: 'Jatuh Tempo',
      waiting: 'Menunggu',
    },
    empty: 'Kotak masuk Anda kosong.',
    emptyTeam: 'Tim Anda tidak memiliki pekerjaan terbuka.',
    loadError: 'Gagal memuat kotak masuk — {error}',
    unavailable: 'Kotak masuk memerlukan backend Engine.',
    claim: 'Klaim',
    claimed: 'Diklaim',
    claimFailed: 'Gagal mengklaim',
    refresh: 'Muat ulang',
    noDue: 'Tanpa jatuh tempo',
    age: '{days} h',
    record: '{collection} · {id}',
    filters: { state: 'Status', workflow: 'Alur kerja', collection: 'Koleksi', any: 'Semua' },
    bulk: {
      selectRow: 'Pilih baris',
      selectAll: 'Pilih semua baris',
      selected: '{count} dipilih',
      open: 'Tugaskan ulang…',
      title: 'Tugaskan ulang pekerjaan',
      modeSelected: 'Baris terpilih',
      modeMatching: 'Semua yang cocok',
      matchingDescription:
        'Setiap instans aktif yang cocok dengan filter status dan alur kerja di atas serta penerima tugas saat ini di bawah (minimal satu). Engine memeriksa setiap instans seperti penugasan tunggal.',
      fromAssignee: 'Penerima tugas saat ini',
      toAssignee: 'Penerima tugas baru',
      toAssigneeDescription: 'Kosongkan untuk melepas penugasan.',
      needFilter: 'Isi filter status atau alur kerja, atau penerima tugas saat ini.',
      collectionBlocksMatching:
        'Semua yang cocok tidak dapat dibatasi ke satu koleksi: instans dari koleksi lain juga akan dipindahkan. Kosongkan filter koleksi, atau pilih barisnya.',
      submit: 'Tugaskan ulang',
      cancel: 'Batal',
      result: '{reassigned} ditugaskan ulang, {unchanged} tidak berubah, {skipped} dilewati',
      failed: 'Gagal menugaskan ulang',
    },
  },
  calendars: {
    title: 'Kalender Kerja',
    subtitle: 'Minggu kerja dan hari libur untuk alur kerja yang menghitung hari kerja.',
    add: 'Tambah Kalender',
    builtIn: 'Bawaan',
    defaultName: 'Bawaan',
    defaultDescription: 'Senin sampai Jumat, UTC, tanpa hari libur. Dipakai bila alur kerja tidak menyebut kalender.',
    columns: {
      key: 'Kunci',
      name: 'Nama',
      timezone: 'Zona Waktu',
      workingDays: 'Hari Kerja',
      holidays: 'Hari Libur',
    },
    holidayCount: '{count} hari libur',
    edit: 'Sunting',
    delete: 'Hapus',
    empty: 'Belum ada kalender. Alur kerja yang menghitung hari kerja memakai kalender bawaan.',
    loadError: 'Gagal memuat kalender — {error}',
    accessDenied: 'Hanya administrator yang dapat mengelola kalender kerja.',
    unavailable: 'Kalender kerja memerlukan backend Engine.',
    weekdays: {
      1: 'Sen',
      2: 'Sel',
      3: 'Rab',
      4: 'Kam',
      5: 'Jum',
      6: 'Sab',
      7: 'Min',
    },
    modal: {
      titleAdd: 'Tambah Kalender',
      titleEdit: 'Sunting Kalender {key}',
      key: 'Kunci',
      keyDescription: 'Huruf kecil, angka, - dan _. Tidak dapat diubah kemudian.',
      name: 'Nama',
      timezone: 'Zona waktu',
      timezoneDescription: 'Zona waktu IANA, mis. Asia/Singapore.',
      workingDays: 'Hari kerja',
      holidays: 'Hari libur',
      holidayDate: 'Tanggal',
      holidayName: 'Nama',
      addHoliday: 'Tambah hari libur',
      removeHoliday: 'Hapus hari libur',
      noHolidays: 'Tidak ada hari libur.',
    },
    validation: {
      keyRequired: 'Kunci wajib diisi.',
      keyInvalid: 'Gunakan huruf kecil, angka, - dan _ (paling banyak 64).',
      keyReserved: '"default" adalah kalender bawaan.',
      noWorkingDay: 'Pilih setidaknya satu hari kerja.',
      holidayDateInvalid: 'Setiap hari libur memerlukan tanggal.',
      holidayNameRequired: 'Setiap hari libur memerlukan nama.',
      holidayDuplicate: 'Sebuah tanggal tercantum dua kali.',
    },
    notifications: {
      created: 'Kalender dibuat',
      updated: 'Kalender diperbarui',
      deleted: 'Kalender dihapus',
      saveFailed: 'Gagal menyimpan kalender',
      deleteFailed: 'Gagal menghapus kalender',
    },
    deleteModal: {
      title: 'Hapus Kalender',
      description: 'Hapus kalender "{key}"? Kalender yang masih disebut alur kerja tidak dapat dihapus.',
    },
    preview: {
      title: 'Pratinjau Jatuh Tempo',
      description: 'Dari sebuah tanggal, tambahkan sejumlah hari, dihitung persis seperti pewaktu alur kerja.',
      from: 'Dari',
      days: 'Hari',
      run: 'Pratinjau',
      dueAt: 'Jatuh tempo',
      skipped: 'Tanggal yang dilewati',
      noneSkipped: 'Tidak ada tanggal yang dilewati.',
      failed: 'Pratinjau gagal',
    },
  },
};
