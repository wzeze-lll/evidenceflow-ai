import { db } from "@/db/database";
import { DEFAULT_SETTINGS } from "@/stores/settings-store";

export async function exportData() {
  return db.transaction("r", db.tables, async () => {
    const data: Record<string, unknown[]> = {};
    for (const table of db.tables) {
      const rows = await table.toArray();
      data[table.name] = table.name === "settings"
        ? rows.map(s => ({ ...s, aiApiKey: s.aiApiKey ? "[已隐藏]" : "" })) : rows;
    }
    return data;
  });
}

export async function clearData() {
  await db.transaction("rw", db.tables, async () => {
    for (const table of db.tables) await table.clear();
    await db.settings.put({ id: "user-settings", ...DEFAULT_SETTINGS });
  });
}
