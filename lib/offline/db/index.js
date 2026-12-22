import Dexie from "dexie";

import { tables, tablesV1, databaseVersion } from "./schema";

class SAIDatabase extends Dexie {
  constructor() {
    super("SAI_Offline_DB");

    // v1 first so browsers already on v1 upgrade cleanly to v2
    // (Dexie applies each version's stores in order).
    this.version(1).stores(tablesV1);

    this.version(databaseVersion).stores(tables);
  }
}

export const offlineDB = new SAIDatabase();
