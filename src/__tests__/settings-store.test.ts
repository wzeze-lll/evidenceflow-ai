import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/db/database";
import { useSettingsStore } from "@/stores/settings-store";

afterEach(async () => { await db.settings.clear(); });

describe("saved provider settings", () => {
  it.each([
    ["openai", "gpt-4o"],
    ["deepseek", "deepseek-chat"],
    ["custom", "private-model"],
  ] as const)("preserves %s model %s across reloads", async (aiProvider, aiModel) => {
    const saved = { ...useSettingsStore.getState().settings, id: "user-settings", aiProvider, aiModel };
    await db.settings.put(saved);
    await useSettingsStore.getState().load();
    expect(useSettingsStore.getState().settings.aiModel).toBe(aiModel);
    expect(useSettingsStore.getState().settings.aiProvider).toBe(aiProvider);
    expect((await db.settings.get("user-settings"))?.aiModel).toBe(aiModel);
  });
});
