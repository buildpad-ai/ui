/** `interfaces.repeater` — strings of the Repeater (repeating group) interface. */
export interface RepeaterTranslations {
  /** Button that appends a row */
  addRow: string;
  /** Accessible name of a row's remove button (`{row}` = 1-based row number) */
  removeRow: string;
  /** Shown when the group has no rows */
  empty: string;
  /** Shown in place of a yes/no child's value in read-only mode */
  yes: string;
  no: string;
}

export const repeaterDefaults: RepeaterTranslations = {
  addRow: 'Add row',
  removeRow: 'Remove row {row}',
  empty: 'No rows yet.',
  yes: 'Yes',
  no: 'No',
};

export const repeaterId: RepeaterTranslations = {
  addRow: 'Tambah baris',
  removeRow: 'Hapus baris {row}',
  empty: 'Belum ada baris.',
  yes: 'Ya',
  no: 'Tidak',
};
