import "fake-indexeddb/auto";
import { beforeEach, it, expect } from "vitest";
import { db } from "@/db/database";
import { exportConversations } from "@/services/conversations/export-conversations";

beforeEach(async () => { for (const table of db.tables) await table.clear(); });
async function seed(content: string) {
  await db.conversations.put({ id: "c", documentId: "deleted", createdAt: "2026-12-02", updatedAt: "2026-12-02", messages: [{ id: "m", role: "user", content, createdAt: "2026-12-02", citations: [{ id: "cite", chunkId: "chunk", documentId: "deleted", documentName: "a.txt", text: "原文", relation: "uncertain" }] }] });
}
it("exports saved history with citation metadata and an explicit attachment boundary", async () => {
  await seed("正文");
  const result = JSON.parse((await exportConversations("json")).content);
  expect(result.version).toBe(1); expect(result.includesOriginalFiles).toBe(false);
  expect(result.conversations[0].documentName).toBe("来源文档已删除");
  expect(result.conversations[0].messages[0].citations[0].text).toBe("原文");
  expect(result.settings).toBeUndefined();
});
it("quotes multiline CSV and neutralizes formula prefixes without modifying stored messages", async () => {
  const content = '=SUM(1,2)\n"引号"';
  await seed(content);
  const csv = (await exportConversations("csv")).content;
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(csv).toContain('"\'=SUM(1,2)\n""引号"""');
  expect((await db.conversations.get("c"))?.messages[0].content).toBe(content);
});
it("can export an empty workspace without inventing conversations", async () => {
  expect(JSON.parse((await exportConversations("json")).content).conversations).toEqual([]);
  expect((await exportConversations("csv")).content.split("\r\n")).toHaveLength(2);
});
