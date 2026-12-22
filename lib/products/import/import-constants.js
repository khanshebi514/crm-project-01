export const IMPORT_MODES = {
  CREATE_ONLY: "CREATE_ONLY",

  CREATE_AND_UPDATE: "CREATE_AND_UPDATE",

  PRICE_UPDATE_ONLY: "PRICE_UPDATE_ONLY",
};

// MEDIUM #21: hard caps so one upload cannot run unbounded.
export const MAX_IMPORT_ROWS = 1000;
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
