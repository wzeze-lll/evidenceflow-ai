import type { Document, DocumentChunk } from "@/types";

export function parseArrayResponse(text: string): unknown[] {
  let value: unknown;
  try {
    value = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  } catch {
    throw new Error("AI 返回格式无效，请重试；未生成替代分析结果。");
  }
  if (!Array.isArray(value)) throw new Error("AI 返回的分析结果必须是数组，请重试。");
  return value;
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("AI 分析条目格式无效，请重试。");
  }
  return value as Record<string, unknown>;
}

export function textField(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new Error("AI 分析缺少必要文本，请重试。");
  return value;
}

export function choice<T extends string>(value: unknown, choices: readonly T[]): T {
  if (!choices.includes(value as T)) throw new Error("AI 返回了未知的分析类别，请重试。");
  return value as T;
}

export function verifiedSource(
  ref: unknown, quote: unknown, documents: Document[], chunks: DocumentChunk[]
): Document {
  const name = textField(ref).trim();
  const byId = documents.filter(d => d.id === name);
  const matches = byId.length ? byId : documents.filter(d => d.fileName.trim().toLowerCase() === name.toLowerCase());
  if (matches.length !== 1) throw new Error("AI 引用的文档不存在或名称不唯一，请重试。");
  const doc = matches[0];
  const normalize = (s: string) => s.replace(/\s+/g, " ").trim();
  const excerpt = normalize(textField(quote));
  if (!chunks.some(c => c.documentId === doc.id && normalize(c.content).includes(excerpt))) {
    throw new Error("AI 引用未在对应原文中找到，请重试并核对文档。");
  }
  return doc;
}
