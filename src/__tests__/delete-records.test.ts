import "fake-indexeddb/auto";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { db } from "@/db/database";
import { deleteConversation, deleteDocument } from "@/services/conversations/delete-records";
import { saveResponse } from "@/services/conversations/save-response";
import type { AIConversation, AIMessage } from "@/types";
const conversation: AIConversation = { id: "conv", documentId: "a", messages: [], createdAt: "", updatedAt: "" };
const answer: AIMessage = { id: "answer", role: "assistant", content: "答案", citations: [], createdAt: "" };
beforeEach(async () => {
  await Promise.all([db.conversations.clear(), db.claims.clear(), db.evidences.clear(), db.documents.clear(), db.chunks.clear(), db.workspaces.clear()]);
  await db.documents.put({ id: "a", workspaceId: "w", fileName: "a.txt", fileType: "txt", fileSize: 1, pageCount: 1, wordCount: 1, parseStatus: "ready", tags: [], isFavorite: false, keywords: [], chunkCount: 0, createdAt: "", updatedAt: "" });
  await db.conversations.put(conversation);
  await db.claims.put({ id: "claim", conversationId: "conv", content: "结论", confidence: "medium", evidenceCount: 1, supportCount: 1, contradictCount: 0, createdAt: "" });
  await db.evidences.put({ id: "e", claimId: "claim", citationId: "e", documentId: "b", documentName: "b", text: "引用其他文档", relation: "support", createdAt: "" });
});
afterEach(() => vi.restoreAllMocks());
it("clears the conversation and all its evidence including cross-document citations", async () => {
  await deleteConversation("conv");
  expect(await db.conversations.count()).toBe(0);
  expect(await db.claims.count()).toBe(0);
  expect(await db.evidences.count()).toBe(0);
});
it("rolls back related deletions if clearing the conversation fails", async () => {
  vi.spyOn(db.conversations, "delete").mockRejectedValueOnce(new Error("storage failure"));
  await expect(deleteConversation("conv")).rejects.toThrow("storage failure");
  expect(await db.conversations.count()).toBe(1);
  expect(await db.claims.count()).toBe(1);
  expect(await db.evidences.count()).toBe(1);
  expect(await db.documents.count()).toBe(1);
});
it("does not resurrect a deleted conversation when a delayed answer arrives", async () => {
  await deleteConversation("conv");
  await expect(saveResponse({ ...conversation, messages: [answer] }, "问题", answer)).rejects.toThrow("原对话已被删除");
  expect(await db.conversations.count()).toBe(0);
});
it("updates surviving cross-document claim counts when its source is deleted", async () => {
  await deleteDocument("b");
  expect(await db.claims.get("claim")).toMatchObject({ evidenceCount: 0, supportCount: 0, contradictCount: 0, confidence: "unverified" });
  expect(await db.conversations.count()).toBe(1);
});
it("rolls back the entire document deletion when its final write fails", async () => {
  vi.spyOn(db.documents, "delete").mockRejectedValueOnce(new Error("document failure"));
  await expect(deleteDocument("a")).rejects.toThrow("document failure");
  expect(await db.conversations.count()).toBe(1);
  expect(await db.claims.count()).toBe(1);
  expect(await db.evidences.count()).toBe(1);
  expect(await db.documents.count()).toBe(1);
});

it("removes a document together with its conversation and cross-document evidence", async () => {
  await deleteDocument("a");
  expect(await db.documents.count()).toBe(0);
  expect(await db.conversations.count()).toBe(0);
  expect(await db.claims.count()).toBe(0);
  expect(await db.evidences.count()).toBe(0);
});
