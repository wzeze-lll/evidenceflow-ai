import { afterEach, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider } from "@/services/ai/openai-provider";
import type { Document, DocumentChunk } from "@/types";
const docs: Document[] = ["a", "b", "c"].map(id => ({ id, fileName: `${id}.txt`, workspaceId: "w", fileType: "txt", fileSize: 20, pageCount: 1, wordCount: 10, parseStatus: "ready", tags: [], isFavorite: false, createdAt: "", updatedAt: "", keywords: [], chunkCount: 1 }));
const chunks: DocumentChunk[] = docs.map(d => ({ id: `c-${d.id}`, documentId: d.id, content: `原文 ${d.id} 的数值是 10。`, position: 0, keywords: [], createdAt: "" }));
const provider = new OpenAICompatibleProvider({ apiKey: "fixture", baseUrl: "https://example.invalid", model: "fixture" }, "fixture", "fixture");
const conflict = () => ({ topic: "数值", level: "low", type: "data", aiAnalysis: "待核验的分析", suggestedVerification: "对照原文", documents: chunks.slice(0, 2).map(c => ({ documentRef: c.documentId, viewpoint: "数值记录", evidence: c.content })) });
const topic = () => ({ topic: "数值", level: "moderate", description: "相同记录", supportingDocuments: chunks.slice(0, 2).map(c => ({ documentRef: c.documentId, excerpt: c.content })), opposingDocuments: [], coveragePercentage: 999 });
function reply(value: unknown, raw = false) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: raw ? value : JSON.stringify(value) } }] }))));
}
afterEach(() => vi.unstubAllGlobals());
it("accepts an empty analysis without fabricating conflicts", async () => {
  reply([]); expect(await provider.detectConflicts([], docs, chunks)).toEqual([]);
  const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
  expect(body.messages[0].content).toContain("没有可靠冲突时返回空数组");
  expect(body.messages[1].content).toContain("文档 ID: a");
});
it("throws on invalid JSON instead of using length or keyword differences", async () => {
  reply("broken", true); await expect(provider.detectConflicts([], docs, chunks)).rejects.toThrow("格式无效");
  await expect(provider.generateConsensusTopics([], docs, chunks)).rejects.toThrow("格式无效");
});
it("rejects unknown sources rather than assigning the first document", async () => {
  const value = conflict(); value.documents[1].documentRef = "unknown"; reply([value]);
  await expect(provider.detectConflicts([], docs, chunks)).rejects.toThrow("文档不存在");
});
it("rejects an invented quotation", async () => {
  const value = conflict(); value.documents[0].evidence = "不存在的原文"; reply([value]);
  await expect(provider.detectConflicts([], docs, chunks)).rejects.toThrow("原文中找到");
});
it("rejects duplicate sources masquerading as a multi-document conflict", async () => {
  const value = conflict(); value.documents = [value.documents[0], value.documents[0]]; reply([value]);
  await expect(provider.detectConflicts([], docs, chunks)).rejects.toThrow("不足两份");
});
it("resolves a unique exact filename for compatible providers", async () => {
  const value = conflict(); value.documents[0].documentRef = "a.txt"; reply([value]);
  expect((await provider.detectConflicts([], docs, chunks))[0].documents[0].documentId).toBe("a");
});
it("rejects an ambiguous filename", async () => {
  const value = conflict(); value.documents[0].documentRef = "a.txt"; reply([value]);
  await expect(provider.detectConflicts([], [docs[0], {...docs[1],fileName:"a.txt"}], chunks)).rejects.toThrow("不唯一");
});
it("deduplicates consensus sources and computes coverage from actual documents", async () => {
  const value = topic(); value.supportingDocuments.push(value.supportingDocuments[0]); reply([value]);
  const result = (await provider.generateConsensusTopics([], docs, chunks))[0];
  expect(result.supportingDocuments).toHaveLength(2); expect(result.coveragePercentage).toBe(67);
});
it("rejects a document appearing on both sides of the same topic", async () => {
  const value = {...topic(),opposingDocuments:[topic().supportingDocuments[0]]}; reply([value]);
  await expect(provider.generateConsensusTopics([], docs, chunks)).rejects.toThrow("立场重复");
});
it.each([null, {}, [{ topic: "missing fields" }]])("rejects malformed structures: %j", async value => {
  reply(value); await expect(provider.detectConflicts([], docs, chunks)).rejects.toThrow();
});
it("preserves section citations in decision briefs", async () => {
  reply({sections:[{title:"事实", content:"数值 [Chunk 2]", order:1}]});
  const result = await provider.generateDecisionBrief({projectId:"p",title:"简报",target:"study_summary",audience:"self",detail:"concise"},docs,chunks);
  expect(result.sections[0].citations[0].chunkId).toBe("c-b");
});

it("does not confuse an absent model answer with no conflicts", async () => {
  reply("", true);
  await expect(provider.detectConflicts([], docs, chunks)).rejects.toThrow();
  await expect(provider.generateConsensusTopics([], docs, chunks)).rejects.toThrow();
});
