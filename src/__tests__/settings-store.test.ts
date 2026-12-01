import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/database";
import { useSettingsStore } from "@/stores/settings-store";

beforeEach(async () => { await useSettingsStore.getState().flush(); await db.settings.clear(); await useSettingsStore.getState().load(); });
afterEach(async () => { await useSettingsStore.getState().flush(); vi.restoreAllMocks(); await db.settings.clear(); });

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

it("rolls back a failed settings save and exposes the failure", async () => {
  await useSettingsStore.getState().update({ aiModel: "saved-model" });
  vi.spyOn(db.settings, "put").mockRejectedValueOnce(new Error("quota exceeded"));
  const result = await useSettingsStore.getState().update({ aiModel: "unsaved-model" });
  expect(result).toBe(false);
  expect(useSettingsStore.getState().settings.aiModel).toBe("saved-model");
  expect(useSettingsStore.getState().error).toContain("设置未保存");
  expect((await db.settings.get("user-settings"))?.aiModel).toBe("saved-model");
});
it("serializes rapid edits without losing a field or saving an older snapshot last", async () => {
  const original = db.settings.put.bind(db.settings);
  let release!: () => void;
  vi.spyOn(db.settings,"put").mockImplementationOnce((...args) => new Promise<void>(resolve => { release = resolve; }).then(() => original(...args)) as ReturnType<typeof db.settings.put>);
  const first = useSettingsStore.getState().update({ aiModel: "new-model" });
  const second = useSettingsStore.getState().update({ fontSize: "large" });
  await vi.waitFor(() => expect(release).toBeTypeOf("function"));
  expect(db.settings.put).toHaveBeenCalledTimes(1);
  release(); await Promise.all([first,second]);
  expect(await db.settings.get("user-settings")).toMatchObject({ aiModel: "new-model", fontSize: "large" });
  expect(useSettingsStore.getState().saving).toBe(false);
});
it("does not silently switch providers when reading settings fails", async () => {
  await useSettingsStore.getState().update({ aiProvider: "openai", aiModel: "saved-model" });
  vi.spyOn(db.settings,"get").mockRejectedValueOnce(new Error("read failure"));
  await useSettingsStore.getState().load();
  expect(useSettingsStore.getState().settings.aiProvider).toBe("openai");
  expect(useSettingsStore.getState().error).toContain("设置读取失败");
});

it("preserves stored provider fields when the first edit arrives before initial load", async () => {
  await db.settings.put({ ...useSettingsStore.getState().settings, id: "user-settings", aiProvider: "openai", aiModel: "existing-model" });
  vi.resetModules();
  const { useSettingsStore: freshStore } = await import("@/stores/settings-store");
  await freshStore.getState().update({ theme: "dark" });
  expect(await db.settings.get("user-settings")).toMatchObject({ theme: "dark", aiProvider: "openai", aiModel: "existing-model" });
});
