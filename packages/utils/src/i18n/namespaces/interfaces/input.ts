/** `interfaces.input` — strings of the Input interface (accessible names of its buttons). */
export interface InputTranslations {
  /** aria-label of the clear button */
  clear: string;
  showPassword: string;
  hidePassword: string;
  /** Under an integer field holding a fraction (e.g. 2.5). */
  wholeNumber: string;
  /** Under a decimal/float field when a letter or other non-number was typed. */
  notANumber: string;
}

export const inputDefaults: InputTranslations = {
  clear: 'Clear input',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  wholeNumber: 'Enter a whole number.',
  notANumber: 'Enter a number.',
};

export const inputId: InputTranslations = {
  clear: 'Bersihkan input',
  showPassword: 'Tampilkan kata sandi',
  hidePassword: 'Sembunyikan kata sandi',
  wholeNumber: 'Masukkan bilangan bulat.',
  notANumber: 'Masukkan angka.',
};
