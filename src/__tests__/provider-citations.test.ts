import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider } from "@/services/ai/openai-provider";
import type { Document, DocumentChunk } from "@/types";

const document = (id: string): Document => ({
  id, workspaceId: "w", fileName: `${id}.txt`, fileType: "txt", fileSize: 10,
  pageCount: 1, wordCount: 2, parseStatus: "ready", tags: [], isFavorite: false,
  createdAt: "", updatedAt: "", keywords: [], chunkCount: 1,
});
const chunk = (id: string, documentId: string): DocumentChunk => ({
  id, documentId, content: `原文 ${id}`, position: 0, keywords: [], createdAt: "",
});
const documents = [document("a"), document("b")];
const chunks = [chunk("c1", "a"), chunk("c2", "b")];
const context = { documents, chunks };
const provider = new OpenAICompatibleProvider({ apiKey: "test-only", baseUrl: "https://example.invalid", model: "test" }, "Test", "test");
function response(content: string) {
  return vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 })));
}
afterEach(() => vi.unstubAllGlobals());

describe("explicit source citations", () => {
  it("numbers context and resolves a marker without inventing a score or relation", async () => {
    response("结论 [Chunk 2] [Chunk 2] [Chunk 99]");
    const result = await provider.chat([], context);
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]).toMatchObject({ chunkId: "c2", documentId: "b", relation: "uncertain" });
    expect(result.citations[0].relevanceScore).toBeUndefined();
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body.messages[0].content).toContain("[Chunk 2] 【b.txt】");
  });
  it("does not guess passages from a document name or ordinary number", async () => {
    response("《a.txt》有信息，步骤 [1]；片段 1，Chunk 1。");
    expect((await provider.chat([], context)).citations).toEqual([]);
  });
  it("rejects references with no corresponding document", async () => {
    response("[Chunk 1]");
    expect((await provider.chat([], { chunks, documents: [] })).citations).toEqual([]);
  });
  it("uses globally numbered chunks across comparison documents", async () => {
    response("差异见 [Chunk 2]");
    const result = await provider.compareDocuments(documents, [[chunks[0]], [chunks[1]]]);
    expect(result.citations[0].chunkId).toBe("c2");
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body.messages[1].content).toContain("[Chunk 2] b.txt");
  });
  it("asks for explicit chunk references in summaries", async () => {
    response("摘要 [Chunk 1]");
    expect((await provider.summarize(documents[0], [chunks[0]], "简短")).citations[0].chunkId).toBe("c1");
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body.messages[0].content).toContain("[Chunk N]");
    expect(body.messages[1].content).toContain("[Chunk 1]");
  });
});
