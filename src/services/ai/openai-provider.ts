import type { AIProvider } from "./types";
import type {
  Citation,
  ConflictItem,
  ConsensusTopic,
  DecisionBrief,
  Document,
  DocumentChunk,
} from "@/types";
import { parseArrayResponse, record, textField, choice, verifiedSource } from "./source-validation";
import { generateId } from "@/lib/utils";

interface ProviderConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export class OpenAICompatibleProvider implements AIProvider {
  readonly name: string;
  readonly id: string;
  private config: ProviderConfig;

  constructor(config: ProviderConfig, name: string, id: string) {
    this.config = config;
    this.name = name;
    this.id = id;
  }

  async testConnection(): Promise<{ ok: boolean; message: string; latencyMs: number }> {
    const start = Date.now();
    try {
      const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: [{ role: "user", content: "Hello, respond with just 'ok'." }],
          max_tokens: 10,
        }),
      });
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const err = await res.text();
        return { ok: false, message: `HTTP ${res.status}: ${err.slice(0, 200)}`, latencyMs };
      }
      return { ok: true, message: `Connected (${latencyMs}ms)`, latencyMs };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Connection failed",
        latencyMs: Date.now() - start,
      };
    }
  }

  async chat(
    messages: { role: string; content: string }[],
    context?: { chunks: DocumentChunk[]; documents: Document[] }
  ): Promise<{ content: string; citations: Citation[] }> {
    const systemPrompt = this.buildSystemPrompt(context);
    const allMessages = [
      { role: "system", content: systemPrompt },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: allMessages,
        temperature: 0.3,
        max_tokens: 4096,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`AI API error (${res.status}): ${err.slice(0, 300)}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content || "No response from AI.";

    // Parse citations from response if marked
    const citations = this.parseCitations(content, context);
    return { content, citations };
  }

  async streamChat(
    messages: { role: string; content: string }[],
    context?: { chunks: DocumentChunk[]; documents: Document[] },
    onChunk?: (text: string) => void
  ): Promise<{ content: string; citations: Citation[] }> {
    const systemPrompt = this.buildSystemPrompt(context);
    const allMessages = [
      { role: "system", content: systemPrompt },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: allMessages,
        temperature: 0.3,
        max_tokens: 4096,
        stream: true,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`AI API error (${res.status}): ${err.slice(0, 300)}`);
    }

    const reader = res.body?.getReader();
    const decoder = new TextDecoder();
    let fullContent = "";
    let lineBuffer = "";

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        lineBuffer += text;

        // Split on newlines; the last element may be a partial line
        const parts = lineBuffer.split("\n");
        // Keep the last (possibly partial) line in the buffer
        lineBuffer = parts.pop() || "";

        for (const line of parts) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const data = trimmed.slice(6);
          if (data === "[DONE]") continue;
          try {
            const json = JSON.parse(data);
            const delta = json.choices?.[0]?.delta?.content || "";
            fullContent += delta;
            if (onChunk) onChunk(delta);
          } catch {
            // skip parse errors
          }
        }
      }
      // Process any remaining data in the buffer
      if (lineBuffer.trim()) {
        const trimmed = lineBuffer.trim();
        if (trimmed.startsWith("data: ") && trimmed.slice(6) !== "[DONE]") {
          try {
            const json = JSON.parse(trimmed.slice(6));
            const delta = json.choices?.[0]?.delta?.content || "";
            fullContent += delta;
            if (onChunk) onChunk(delta);
          } catch {
            // skip parse errors
          }
        }
      }
    }

    const citations = this.parseCitations(fullContent, context);
    return { content: fullContent, citations };
  }

  async summarize(
    document: Document,
    chunks: DocumentChunk[],
    mode: string
  ): Promise<{ content: string; citations: Citation[] }> {
    const ctx = chunks.map((c, i) => `[Chunk ${i + 1}] ${c.content}`).join("\n\n");
    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: "system",
            content: `你是一个文档分析师。请提供一份${mode}摘要，包括关键要点、重要数据和建议行动。引用具体原文时必须使用 [Chunk N]，N 对应提供的片段编号；没有依据时不要生成引用。`,
          },
          {
            role: "user",
            content: `文档：${document.fileName}\n\n内容：\n${ctx}\n\n请提供一份${mode}摘要。`,
          },
        ],
        temperature: 0.3,
        max_tokens: 2048,
      }),
    });
    if (!res.ok) throw new Error(`Summarization failed: ${res.status}`);
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content || "";
    return { content, citations: this.parseCitations(content, { chunks, documents: [document] }) };
  }

  async compareDocuments(
    documents: Document[],
    relevantChunks: DocumentChunk[][]
  ): Promise<{ content: string; citations: Citation[] }> {
    const allChunks = relevantChunks.flat();
    const ctx = allChunks.map((chunk, i) => {
      const doc = documents.find((d) => d.id === chunk.documentId);
      return `[Chunk ${i + 1}] ${doc?.fileName || "未知文档"}\n${chunk.content}`;
    }).join("\n\n");

    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: "system",
            content: "你是一个文档分析师。比较多份文档，找出相似之处、差异、共同主题和独特观点。引用具体原文必须使用 [Chunk N]，没有依据时不要生成引用。",
          },
          { role: "user", content: `请比较多份文档：\n\n${ctx}` },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      }),
    });
    if (!res.ok) throw new Error(`Comparison failed: ${res.status}`);
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content || "";
    return { content, citations: this.parseCitations(content, { chunks: allChunks, documents }) };
  }

  async detectConflicts(
    _documentIds: string[],
    documents: Document[],
    chunks: DocumentChunk[]
  ): Promise<ConflictItem[]> {
    // Build per-document context for better comparison
    const docMap = new Map<string, { name: string; texts: string[] }>();
    for (const c of chunks) {
      const doc = documents.find((d) => d.id === c.documentId);
      if (!doc) continue;
      if (!docMap.has(doc.id)) docMap.set(doc.id, { name: doc.fileName, texts: [] });
      docMap.get(doc.id)!.texts.push(c.content.slice(0, 500));
    }

    const docContexts = Array.from(docMap.entries()).map(([id, info]) =>
      `【${info.name}】文档 ID: ${id}\n${info.texts.join("\n")}`
    ).join("\n\n========\n\n");

    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: "system",
            content: `你是一个专业的文档分析专家。你的任务是找出多份文档之间的所有差异和潜在冲突。

只报告原文能够支持的实质冲突。篇幅、关键词覆盖或表达方式不同不等于冲突。
每个冲突必须引用至少两份文档的连续原文，documentRef 使用所提供的文档 ID。
没有可靠冲突时返回空数组 []，不得为了凑数量编造差异。

返回 JSON 数组（不要markdown代码块）：
[
  {
    "topic": "冲突主题（中文）",
    "level": "high" | "medium" | "low",
    "type": "data" | "definition" | "opinion" | "timeline" | "methodology",
    "documents": [
      {
        "documentRef": "文档 ID",
        "viewpoint": "该文档的观点（中文）",
        "evidence": "原文引用"
      }
    ],
    "aiAnalysis": "差异分析和影响（中文）",
    "suggestedVerification": "验证建议（中文）"
  }
]

只返回有原文依据的结果，没有冲突就返回 []。`,
          },
          {
            role: "user",
            content: `请分析以下 ${documents.length} 份文档之间的所有差异和冲突：\n\n${docContexts}\n\n找出所有差异点，返回 JSON 数组。`,
          },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      }),
    });

    if (!res.ok) throw new Error(`Conflict detection failed: ${res.status}`);
    const data = await res.json();
    const text = textField(data.choices?.[0]?.message?.content);
    return parseArrayResponse(text).map((value): ConflictItem => {
      const c = record(value);
      if (!Array.isArray(c.documents)) throw new Error("AI 冲突结果缺少来源文档，请重试。");
      const sources = c.documents.map(value => {
        const d = record(value);
        const doc = verifiedSource(d.documentRef, d.evidence, documents, chunks);
        return { documentId: doc.id, documentName: doc.fileName,
          viewpoint: textField(d.viewpoint), evidence: textField(d.evidence) };
      });
      const unique = new Map(sources.map(d => [d.documentId, d]));
      if (unique.size < 2) throw new Error("AI 冲突结果不足两份有效来源，请重试。");
      return { id: generateId(), createdAt: new Date().toISOString(),
        topic: textField(c.topic), level: choice(c.level, ["high", "medium", "low"] as const),
        type: choice(c.type, ["data", "definition", "opinion", "timeline", "methodology"] as const),
        documents: [...unique.values()], aiAnalysis: textField(c.aiAnalysis),
        suggestedVerification: textField(c.suggestedVerification) };
    });
  }

  async generateConsensusTopics(
    _documentIds: string[],
    documents: Document[],
    chunks: DocumentChunk[]
  ): Promise<ConsensusTopic[]> {
    const ctx = chunks.map((c, i) => {
      const doc = documents.find((d) => d.id === c.documentId);
      return `[Chunk ${i + 1}] From "${doc?.fileName}" (document ID: ${c.documentId}):\n${c.content}`;
    }).join("\n\n---\n\n");

    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: "system",
            content: `你是文档共识分析器。找出多份文档之间达成共识的主题。

返回 JSON 数组：
[
  {
    "topic": "共识主题（中文）",
    "level": "strong" | "moderate" | "weak" | "contested",
    "description": "共识描述（中文）",
    "supportingDocuments": [
      {"documentRef": "文档 ID", "excerpt": "连续原文引用"}
    ],
    "opposingDocuments": [],
    "coveragePercentage": 75
  }
]

只返回 JSON 数组。所有内容用中文。documentRef 必须使用文档 ID；excerpt 必须逐字引用提供的原文。没有至少两份文档依据的主题时返回 []。`,
          },
          {
            role: "user",
            content: `分析以下文档片段的共识：\n\n${ctx}\n\n返回 JSON 数组。`,
          },
        ],
        temperature: 0.2,
        max_tokens: 4096,
      }),
    });

    if (!res.ok) throw new Error(`Consensus analysis failed: ${res.status}`);
    const data = await res.json();
    const text = textField(data.choices?.[0]?.message?.content);
    return parseArrayResponse(text).map((value): ConsensusTopic => {
      const t = record(value);
      const mapSources = (values: unknown) => {
        if (!Array.isArray(values)) throw new Error("AI 共识结果缺少来源列表，请重试。");
        const sources = values.map(value => {
          const s = record(value);
          const doc = verifiedSource(s.documentRef, s.excerpt, documents, chunks);
          return { documentId: doc.id, documentName: doc.fileName, excerpt: textField(s.excerpt) };
        });
        return [...new Map(sources.map(s => [s.documentId, s])).values()];
      };
      const supportingDocuments = mapSources(t.supportingDocuments);
      const opposingDocuments = mapSources(t.opposingDocuments ?? []);
      const ids = new Set([...supportingDocuments, ...opposingDocuments].map(d => d.documentId));
      if (!supportingDocuments.length || ids.size < 2 || ids.size !== supportingDocuments.length + opposingDocuments.length) {
        throw new Error("AI 共识来源不足或立场重复，请重试。");
      }
      return { id: generateId(), topic: textField(t.topic), description: textField(t.description),
        level: choice(t.level, ["strong", "moderate", "weak", "contested"] as const),
        supportingDocuments, opposingDocuments,
        coveragePercentage: Math.round(100 * supportingDocuments.length / new Set(documents.map(d => d.id)).size) };
    });
  }

  async generateDecisionBrief(
    params: {
      projectId: string;
      title: string;
      target: string;
      audience: string;
      detail: string;
    },
    documents: Document[],
    chunks: DocumentChunk[]
  ): Promise<DecisionBrief> {
    const ctx = chunks.map((c, i) => {
      const doc = documents.find((d) => d.id === c.documentId);
      return `[Chunk ${i + 1}] From "${doc?.fileName}" (document ID: ${c.documentId}):\n${c.content}`;
    }).join("\n\n---\n\n");

    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: "system",
            content: `你是决策简报生成器。根据文档分析生成结构化中文决策简报。

返回 JSON 对象：
{
  "sections": [
    {"title": "一、问题定义", "content": "...", "order": 1},
    {"title": "二、关键事实", "content": "...", "order": 2},
    {"title": "三、主要共识", "content": "...", "order": 3},
    {"title": "四、核心争议", "content": "...", "order": 4},
    {"title": "五、方案比较", "content": "...", "order": 5},
    {"title": "六、风险评估", "content": "...", "order": 6},
    {"title": "七、信息缺口", "content": "...", "order": 7},
    {"title": "八、建议方案", "content": "...", "order": 8},
    {"title": "九、下一步行动", "content": "...", "order": 9}
  ]
}

所有内容必须用中文写。每节 50-200 字。引用来源时标注 [Chunk N]。`,
          },
          {
            role: "user",
            content: `请生成决策简报，标题："${params.title}"。\n\n文档内容：\n${ctx}`,
          },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      }),
    });

    if (!res.ok) throw new Error(`Brief generation failed: ${res.status}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || "{}";

    try {
      const jsonStr = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const parsed = JSON.parse(jsonStr);
      return {
        id: generateId(),
        projectId: params.projectId,
        title: params.title,
        target: params.target as DecisionBrief["target"],
        audience: params.audience as DecisionBrief["audience"],
        detail: params.detail as DecisionBrief["detail"],
        sections: (parsed.sections || []).map((s: Record<string, unknown>) => ({
          id: generateId(),
          title: String(s.title || ""),
          content: String(s.content || ""),
          citations: this.parseCitations(String(s.content || ""), { chunks, documents }),
          order: Number(s.order || 0),
        })),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } catch {
      return {
        id: generateId(),
        projectId: params.projectId,
        title: params.title,
        target: params.target as DecisionBrief["target"],
        audience: params.audience as DecisionBrief["audience"],
        detail: params.detail as DecisionBrief["detail"],
        sections: [
          {
            id: generateId(),
            title: "I. Analysis",
            content: text.slice(0, 2000),
            citations: [],
            order: 1,
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  }

  private buildSystemPrompt(context?: { chunks: DocumentChunk[]; documents: Document[] }): string {
    let prompt = `你是一个智能文档分析助手。基于提供的文档内容回答用户问题。

原则：
1. 引用具体原文时必须使用 [Chunk N]，N 对应提供的片段编号；没有依据时不要生成引用。文档名称不能代替片段编号。
2. 诚实说明文档中有和没有的内容
3. 多份文档分歧时客观指出
4. 区分事实和分析推断
5. 信息缺失时明确告知
6. 用中文回答
7. 禁止使用 Markdown 格式（不用**加粗**、不用表格、不用分隔线、不用标题、不用Emoji）。用自然的段落文字。

`;

    if (context?.chunks && context.chunks.length > 0) {
      prompt += `\n--- 参考文档内容 ---\n`;
      for (let i = 0; i < context.chunks.length; i++) {
        const chunk = context.chunks[i];
        const doc = context.documents?.find((d) => d.id === chunk.documentId);
        prompt += `\n[Chunk ${i + 1}] 【${doc?.fileName || "未知文档"}】`;
        if (chunk.pageNumber) prompt += ` 第${chunk.pageNumber}页`;
        if (chunk.sectionTitle) prompt += ` ${chunk.sectionTitle}`;
        prompt += `:\n${chunk.content}\n`;
      }
    }

    return prompt;
  }

  private parseCitations(
    content: string,
    context?: { chunks: DocumentChunk[]; documents: Document[] }
  ): Citation[] {
    if (!context?.chunks || context.chunks.length === 0) return [];
    const citations: Citation[] = [];
    const seen = new Set<number>();

    // Only explicit chunk markers identify a source; a document name or bare
    // number is not enough to choose a passage on the user's behalf.
    const patterns = [/\[Chunk\s*(\d+)\]/gi];

    for (const regex of patterns) {
      let match;
      while ((match = regex.exec(content)) !== null) {
        const idx = parseInt(match[1]) - 1;
        if (idx >= 0 && idx < context.chunks.length && !seen.has(idx)) {
          seen.add(idx);
          const chunk = context.chunks[idx];
          const doc = context.documents?.find((d) => d.id === chunk.documentId);
          if (!doc) continue;
          citations.push({
            id: generateId(),
            chunkId: chunk.id,
            documentId: chunk.documentId,
            documentName: doc?.fileName || "未知",
            text: chunk.content.slice(0, 300),
            pageNumber: chunk.pageNumber,
            sectionTitle: chunk.sectionTitle || "正文",
            relation: "uncertain",
          });
        }
      }
    }

    // A marker identifies the passage, not whether it supports the claim.
    // Leave relation unassessed and do not manufacture a relevance score.
    return citations.slice(0, 10);
  }
}
