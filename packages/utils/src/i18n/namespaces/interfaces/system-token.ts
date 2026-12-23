/** `interfaces.systemToken` — strings of the SystemToken interface. */
export interface SystemTokenTranslations {
  /** Clipboard notification */
  copySuccess: string;
  copyFail: string;
  placeholder: {
    /** Token exists on the server (masked) */
    saved: string;
    /** No token yet and the Generate control is available */
    generateHint: string;
    /** No token and the field is disabled / read-only */
    none: string;
  };
  /** aria-labels of the input actions */
  copyToken: string;
  regenerateToken: string;
  generateToken: string;
  removeToken: string;
  /** Alert shown after a token was generated */
  backupNotice: string;
  /**
   * The token's kind (opt-in `kindChoice`): what the Engine accepts it for.
   * Written beside the token, never read back.
   */
  kind: {
    /** Label of the required choice shown beside a new token */
    label: string;
    /** Option: a credential on the item routes and GET /api/users/me */
    data: string;
    /** Option: a credential on the MCP endpoints only */
    mcp: string;
    /** After a fresh token: what it will be saved as */
    chosenData: string;
    chosenMcp: string;
    /** A saved token: its kind is never served back */
    savedUnknown: string;
    /** The account holds administrator access */
    adminWarning: string;
  };
}

export const systemTokenDefaults: SystemTokenTranslations = {
  copySuccess: 'Token copied to clipboard',
  copyFail: 'Failed to copy token',
  placeholder: {
    saved: 'Value Securely Saved',
    generateHint: 'Click "Generate Token" to create a static access token this account can use to call the API',
    none: 'No token set',
  },
  copyToken: 'Copy token',
  regenerateToken: 'Regenerate token',
  generateToken: 'Generate token',
  removeToken: 'Remove token',
  backupNotice:
    'Make sure to back up and copy the token above. For security reasons, you will not be able to view it again after saving.',
  kind: {
    label: 'Use this token for',
    data: 'Data API (items, /users/me)',
    mcp: 'MCP',
    chosenData:
      'This token will be saved as a Data API token: it works on the item routes (/api/items/…) and GET /api/users/me, not on MCP.',
    chosenMcp:
      'This token will be saved as an MCP token: it works on the MCP endpoints only, not on the Data API (items). An MCP token is normally issued by the Buildpad platform.',
    savedUnknown:
      "A token is saved. Its kind (Data API or MCP) can't be shown: to change it, generate a new token and choose its kind.",
    adminWarning:
      "This account holds administrator access. An administrator's token never works on the Data API (items), only on MCP. For a Data API token, use a service account without administrator access.",
  },
};

export const systemTokenId: SystemTokenTranslations = {
  copySuccess: 'Token disalin ke papan klip',
  copyFail: 'Gagal menyalin token',
  placeholder: {
    saved: 'Nilai Tersimpan dengan Aman',
    generateHint: 'Klik "Buat Token" untuk membuat token akses statis yang dapat dipakai akun ini untuk memanggil API',
    none: 'Belum ada token',
  },
  copyToken: 'Salin token',
  regenerateToken: 'Buat ulang token',
  generateToken: 'Buat token',
  removeToken: 'Hapus token',
  backupNotice:
    'Pastikan untuk mencadangkan dan menyalin token di atas. Demi keamanan, Anda tidak akan dapat melihatnya lagi setelah menyimpan.',
  kind: {
    label: 'Gunakan token ini untuk',
    data: 'Data API (items, /users/me)',
    mcp: 'MCP',
    chosenData:
      'Token ini akan disimpan sebagai token Data API: berlaku di rute item (/api/items/…) dan GET /api/users/me, tidak di MCP.',
    chosenMcp:
      'Token ini akan disimpan sebagai token MCP: hanya berlaku di endpoint MCP, tidak di Data API (items). Token MCP biasanya diterbitkan oleh platform Buildpad.',
    savedUnknown:
      'Token sudah tersimpan. Jenisnya (Data API atau MCP) tidak dapat ditampilkan: untuk mengubahnya, buat token baru dan pilih jenisnya.',
    adminWarning:
      'Akun ini memiliki akses administrator. Token administrator tidak pernah berlaku di Data API (items), hanya di MCP. Untuk token Data API, gunakan akun layanan tanpa akses administrator.',
  },
};
