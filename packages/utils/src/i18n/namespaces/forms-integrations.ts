/**
 * `forms.integrations` — strings of the form builder's integrations
 * (searchable fields, submission search, parent link / related forms,
 * API integration groups). Part of the `forms` namespace; kept in its own
 * file so the defaults and the Indonesian catalog stay side by side.
 */

export interface FormIntegrationsTranslations {
  /** Builder tab heading */
  tab: string;
  searchable: {
    /** Palette group heading */
    paletteTitle: string;
    paletteEmpty: string;
    /** Every active searchable field is already placed in this form */
    paletteAllPlaced: string;
    /** Badge on a placed searchable field */
    badge: string;
    manager: {
      title: string;
      key: string;
      keyHelp: string;
      label: string;
      type: string;
      create: string;
      retire: string;
      retired: string;
      active: string;
      typeLocked: string;
      empty: string;
    };
    problems: {
      key_invalid: string;
      key_taken: string;
      type_invalid: string;
      label_missing: string;
      collection_missing: string;
      /** {key} {type} {actual} */
      type_conflict: string;
    };
    types: {
      string: string;
      text: string;
      integer: string;
      decimal: string;
      date: string;
      datetime: string;
      boolean: string;
      uuid: string;
    };
  };
  search: {
    title: string;
    addCondition: string;
    removeCondition: string;
    field: string;
    operator: string;
    value: string;
    search: string;
    reset: string;
    sortBy: string;
    newestFirst: string;
    oldestFirst: string;
    source: string;
    /** Record reference column heading */
    reference: string;
    noResults: string;
    /** {total} */
    total: string;
    /** {sources} */
    skipped: string;
    previous: string;
    next: string;
    failed: string;
    yes: string;
    no: string;
    operators: {
      _eq: string;
      _neq: string;
      _contains: string;
      _gt: string;
      _gte: string;
      _lt: string;
      _lte: string;
      _null: string;
      _nnull: string;
    };
  };
  parentLink: {
    title: string;
    help: string;
    collection: string;
    field: string;
    childCollections: string;
    childCollectionsHelp: string;
    remove: string;
  };
  related: {
    title: string;
    empty: string;
    failed: string;
    addChild: string;
  };
  apiGroups: {
    title: string;
    help: string;
    add: string;
    remove: string;
    label: string;
    service: string;
    serviceHelp: string;
    noServices: string;
    fields: string;
    buttonLabel: string;
    defaultButton: string;
    /** {count} */
    filled: string;
    failedTitle: string;
    noValues: string;
    problems: {
      service_invalid: string;
      no_fields: string;
      field_missing: string;
    };
  };
}

export const formIntegrationsDefaults: FormIntegrationsTranslations = {
  tab: 'Integrations',
  searchable: {
    paletteTitle: 'Searchable fields',
    paletteEmpty: 'No searchable fields set up yet',
    paletteAllPlaced: 'All searchable fields are already in this form',
    badge: 'searchable',
    manager: {
      title: 'Searchable fields',
      key: 'Key',
      keyHelp: 'Lowercase letters, digits and underscores; starts with a letter. Same key in every form.',
      label: 'Label',
      type: 'Type',
      create: 'Create searchable field',
      retire: 'Retire',
      retired: 'Retired',
      active: 'Active',
      typeLocked: 'The type cannot change once the field is created.',
      empty: 'No searchable fields yet.',
    },
    problems: {
      key_invalid: 'Use lowercase letters, digits and underscores, starting with a letter (at most 63 characters).',
      key_taken: 'A searchable field with this key already exists.',
      type_invalid: 'Choose a type.',
      label_missing: 'Enter a label.',
      collection_missing: 'No submission collection is set.',
      type_conflict: 'Column "{key}" already exists as {actual}; a searchable field of type {type} cannot use it.',
    },
    types: {
      string: 'Short text',
      text: 'Long text',
      integer: 'Whole number',
      decimal: 'Decimal',
      date: 'Date',
      datetime: 'Date and time',
      boolean: 'Yes / no',
      uuid: 'Identifier (UUID)',
    },
  },
  search: {
    title: 'Search submissions',
    addCondition: 'Add condition',
    removeCondition: 'Remove condition',
    field: 'Field',
    operator: 'Operator',
    value: 'Value',
    search: 'Search',
    reset: 'Reset',
    sortBy: 'Sort by',
    newestFirst: 'newest first',
    oldestFirst: 'oldest first',
    source: 'Form',
    reference: 'Reference',
    noResults: 'No submissions match.',
    total: '{total} results',
    skipped: 'Left out (no access): {sources}',
    previous: 'Previous',
    next: 'Next',
    failed: 'The search failed.',
    yes: 'Yes',
    no: 'No',
    operators: {
      _eq: 'equals',
      _neq: 'does not equal',
      _contains: 'contains',
      _gt: 'after / greater than',
      _gte: 'on or after / at least',
      _lt: 'before / less than',
      _lte: 'on or before / at most',
      _null: 'is empty',
      _nnull: 'is not empty',
    },
  },
  parentLink: {
    title: 'Parent link',
    help: 'Submissions of this form point at a parent record. The link is set when the record is created and cannot change afterwards.',
    collection: 'Parent collection',
    field: 'Parent field',
    childCollections: 'Child collections',
    childCollectionsHelp: 'Collections listed under "Related forms" on this form\'s records.',
    remove: 'Remove parent link',
  },
  related: {
    title: 'Related forms',
    empty: 'No related forms yet.',
    failed: 'Related forms could not be loaded.',
    addChild: 'Add',
  },
  apiGroups: {
    title: 'API integration groups',
    help: 'A button sends the current answers to a server-side service and fills the group\'s fields with what it returns. Credentials stay on the server.',
    add: 'Add API group',
    remove: 'Remove group',
    label: 'Heading',
    service: 'Service to call',
    serviceHelp:
      'The lookup this group runs, such as a company registry check. Only services set up for forms in the data service are listed.',
    noServices: 'No service is set up for forms yet. Ask an administrator to enable one for forms.',
    fields: 'Fields it fills',
    buttonLabel: 'Button text',
    defaultButton: 'Fetch details',
    filled: '{count} field(s) filled',
    failedTitle: 'Could not fetch details',
    noValues: 'The service returned no values for these fields.',
    problems: {
      service_invalid: 'Enter the service name (lowercase letters, digits, dashes and underscores).',
      no_fields: 'Choose at least one field.',
      field_missing: 'A chosen field is not placed in the form.',
    },
  },
};

export const formIntegrationsId: FormIntegrationsTranslations = {
  tab: 'Integrasi',
  searchable: {
    paletteTitle: 'Field yang dapat dicari',
    paletteEmpty: 'Belum ada field yang dapat dicari',
    paletteAllPlaced: 'Semua field yang dapat dicari sudah ada di formulir ini',
    badge: 'dapat dicari',
    manager: {
      title: 'Field yang dapat dicari',
      key: 'Kunci',
      keyHelp: 'Huruf kecil, angka, dan garis bawah; diawali huruf. Kunci yang sama di setiap formulir.',
      label: 'Label',
      type: 'Tipe',
      create: 'Buat field yang dapat dicari',
      retire: 'Pensiunkan',
      retired: 'Dipensiunkan',
      active: 'Aktif',
      typeLocked: 'Tipe tidak dapat diubah setelah field dibuat.',
      empty: 'Belum ada field yang dapat dicari.',
    },
    problems: {
      key_invalid: 'Gunakan huruf kecil, angka, dan garis bawah, diawali huruf (maksimal 63 karakter).',
      key_taken: 'Field yang dapat dicari dengan kunci ini sudah ada.',
      type_invalid: 'Pilih tipe.',
      label_missing: 'Masukkan label.',
      collection_missing: 'Koleksi pengajuan belum ditentukan.',
      type_conflict: 'Kolom "{key}" sudah ada sebagai {actual}; field bertipe {type} tidak dapat memakainya.',
    },
    types: {
      string: 'Teks pendek',
      text: 'Teks panjang',
      integer: 'Bilangan bulat',
      decimal: 'Desimal',
      date: 'Tanggal',
      datetime: 'Tanggal dan waktu',
      boolean: 'Ya / tidak',
      uuid: 'Pengenal (UUID)',
    },
  },
  search: {
    title: 'Cari pengajuan',
    addCondition: 'Tambah kondisi',
    removeCondition: 'Hapus kondisi',
    field: 'Field',
    operator: 'Operator',
    value: 'Nilai',
    search: 'Cari',
    reset: 'Atur ulang',
    sortBy: 'Urutkan menurut',
    newestFirst: 'terbaru dahulu',
    oldestFirst: 'terlama dahulu',
    source: 'Formulir',
    reference: 'Referensi',
    noResults: 'Tidak ada pengajuan yang cocok.',
    total: '{total} hasil',
    skipped: 'Tidak disertakan (tanpa akses): {sources}',
    previous: 'Sebelumnya',
    next: 'Berikutnya',
    failed: 'Pencarian gagal.',
    yes: 'Ya',
    no: 'Tidak',
    operators: {
      _eq: 'sama dengan',
      _neq: 'tidak sama dengan',
      _contains: 'mengandung',
      _gt: 'setelah / lebih dari',
      _gte: 'pada atau setelah / minimal',
      _lt: 'sebelum / kurang dari',
      _lte: 'pada atau sebelum / maksimal',
      _null: 'kosong',
      _nnull: 'tidak kosong',
    },
  },
  parentLink: {
    title: 'Tautan induk',
    help: 'Pengajuan formulir ini menunjuk ke rekaman induk. Tautan ditetapkan saat rekaman dibuat dan tidak dapat diubah sesudahnya.',
    collection: 'Koleksi induk',
    field: 'Field induk',
    childCollections: 'Koleksi anak',
    childCollectionsHelp: 'Koleksi yang ditampilkan pada "Formulir terkait" di rekaman formulir ini.',
    remove: 'Hapus tautan induk',
  },
  related: {
    title: 'Formulir terkait',
    empty: 'Belum ada formulir terkait.',
    failed: 'Formulir terkait tidak dapat dimuat.',
    addChild: 'Tambah',
  },
  apiGroups: {
    title: 'Grup integrasi API',
    help: 'Tombol mengirim jawaban saat ini ke layanan di server dan mengisi field grup dengan hasilnya. Kredensial tetap di server.',
    add: 'Tambah grup API',
    remove: 'Hapus grup',
    label: 'Judul',
    service: 'Layanan yang dipanggil',
    serviceHelp:
      'Pencarian yang dijalankan grup ini, misalnya pengecekan registri perusahaan. Hanya layanan yang disiapkan untuk formulir di layanan data yang ditampilkan.',
    noServices: 'Belum ada layanan yang disiapkan untuk formulir. Minta administrator mengaktifkannya untuk formulir.',
    fields: 'Field yang diisi',
    buttonLabel: 'Teks tombol',
    defaultButton: 'Ambil detail',
    filled: '{count} field terisi',
    failedTitle: 'Gagal mengambil detail',
    noValues: 'Layanan tidak mengembalikan nilai untuk field ini.',
    problems: {
      service_invalid: 'Masukkan nama layanan (huruf kecil, angka, tanda hubung, dan garis bawah).',
      no_fields: 'Pilih setidaknya satu field.',
      field_missing: 'Field yang dipilih tidak ada di formulir.',
    },
  },
};
