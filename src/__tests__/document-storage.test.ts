import "fake-indexeddb/auto";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { db } from "@/db/database";
import { parseFile } from "@/services/documents/parser";
import { persistDocument } from "@/services/documents/persist-document";
import { clearData, exportData } from "@/services/storage/data-transfer";
import { DEFAULT_SETTINGS } from "@/stores/settings-store";

beforeEach(async () => { for (const table of db.tables) await table.clear(); });
afterEach(() => vi.restoreAllMocks());
async function pending(name = "a.txt") {
  const parsed = await parseFile(new File(["正文内容"], name));
  const pendingId = `pending-${name}`;
  await db.documents.put({ ...parsed.document, id: pendingId, parseStatus: "parsing" });
  return { ...parsed, pendingId };
}
it("rolls back document, workspace and chunks if the final import log fails", async () => {
  const p = await pending();
  vi.spyOn(db.activityLogs, "put").mockRejectedValueOnce(new Error("disk full"));
  await expect(persistDocument(p.pendingId, p.document, p.chunks)).rejects.toThrow("disk full");
  expect(await db.documents.toArray()).toHaveLength(1);
  expect((await db.documents.get(p.pendingId))?.parseStatus).toBe("parsing");
  expect(await db.chunks.count()).toBe(0);
  expect(await db.workspaces.count()).toBe(0);
  await persistDocument(p.pendingId, p.document, p.chunks);
  expect(await db.documents.get(p.pendingId)).toBeUndefined();
  expect(await db.chunks.count()).toBe(p.chunks.length);
});
it("keeps both workspace links when independent imports finish concurrently", async () => {
  const a = await pending("a.txt"), b = await pending("b.txt");
  await Promise.all([persistDocument(a.pendingId, a.document, a.chunks), persistDocument(b.pendingId, b.document, b.chunks)]);
  const workspaces = await db.workspaces.toArray();
  expect(workspaces).toHaveLength(1);
  expect(workspaces[0].documentIds.sort()).toEqual([a.document.id, b.document.id].sort());
});
it("does not reintroduce a document whose pending import was deleted", async () => {
  const p = await pending();
  await db.documents.delete(p.pendingId);
  await expect(persistDocument(p.pendingId, p.document, p.chunks)).rejects.toThrow("导入已取消");
  expect(await db.documents.count()).toBe(0);
  expect(await db.workspaces.count()).toBe(0);
});
it("rejects a same-name import that completed in another tab", async () => {
  const a = await pending(), b = await pending();
  // Give the second independent import its own reservation.
  b.pendingId = "pending-second";
  await db.documents.put({ ...b.document, id: b.pendingId, parseStatus: "parsing" });
  await persistDocument(a.pendingId, a.document, a.chunks);
  await expect(persistDocument(b.pendingId, b.document, b.chunks)).rejects.toThrow("文件已存在");
  expect(await db.chunks.count()).toBe(a.chunks.length);
});
it("exports redacted settings without changing the saved key", async () => {
  await db.settings.put({ id: "user-settings", ...DEFAULT_SETTINGS, aiApiKey: "fixture-only" });
  const result = await exportData();
  expect(result.settings[0]).toMatchObject({ aiApiKey: "[已隐藏]" });
  expect((await db.settings.get("user-settings"))?.aiApiKey).toBe("fixture-only");
});
it("rolls back a full clear if restoring default settings fails", async () => {
  const p = await pending();
  await db.settings.put({ id: "user-settings", ...DEFAULT_SETTINGS, aiModel: "saved-model" });
  vi.spyOn(db.settings, "put").mockRejectedValueOnce(new Error("settings failure"));
  await expect(clearData()).rejects.toThrow("settings failure");
  expect(await db.documents.get(p.pendingId)).toBeDefined();
  expect((await db.settings.get("user-settings"))?.aiModel).toBe("saved-model");
  await clearData();
  expect(await db.documents.count()).toBe(0);
  expect(await db.settings.get("user-settings")).toMatchObject(DEFAULT_SETTINGS);
});
