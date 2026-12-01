import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Send, Loader2, FileText, ExternalLink, Copy, Check, Download, Trash2,
} from "lucide-react";
import { db } from "@/db/database";
import { deleteConversation, deleteDocument } from "@/services/conversations/delete-records";
import { exportConversations } from "@/services/conversations/export-conversations";
import { saveResponse } from "@/services/conversations/save-response";
import { getAIProvider } from "@/services/ai/provider";
import { retrieveRelevantChunks } from "@/services/retrieval/keyword-retrieval";
import { getRelationLabel, getRelationColor } from "@/services/citation/citation-mapper";
import { useAppStore } from "@/stores/app-store";
import type { Document, DocumentChunk, AIMessage, AIConversation } from "@/types";
import { cn, generateId } from "@/lib/utils";

function makeWelcomeMsg(): AIMessage {
  return {
    id: "welcome",
    role: "assistant",
    content: "你好！你可以针对已上传的文档提问，我会引用原文来支撑回答。试试询问关键发现、对比分析或具体话题。",
    citations: [],
    createdAt: new Date().toISOString(),
  };
}

export function AIReader() {
  const [searchParams] = useSearchParams();
  const urlDocId = searchParams.get("doc");
  const { readerDocId, setReaderDocId } = useAppStore();
  const docId = urlDocId;
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [conversation, setConversation] = useState<AIConversation | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([makeWelcomeMsg()]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const loadVersion = useRef(0);
  const pendingDocuments = useRef(new Set<string>());
  const activeDocument = useRef<string | null>(null);
  const [documentLoading, setDocumentLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { openEvidenceDrawer } = useAppStore();

  // Load data for a specific document (or all documents if null).
  // Accepts a targetDocId to support both URL-based initial load and
  // sidebar clicks (which do not change the URL).
  const loadDataForDoc = useCallback(async (targetDocId: string | null) => {
    const version = ++loadVersion.current;
    setDocumentLoading(true); setLoadError(null); setActionError(null);
    activeDocument.current = targetDocId || "";
    loadingRef.current = pendingDocuments.current.has(activeDocument.current);
    setLoading(loadingRef.current);
    setSelectedDoc(null); setChunks([]); setConversation(null);
    setMessages([makeWelcomeMsg()]);
    try {
      const [docs, chs, conv] = await Promise.all([
        db.documents.toArray(),
        targetDocId ? db.chunks.where("documentId").equals(targetDocId).toArray() : db.chunks.toArray(),
        db.conversations.where("documentId").equals(targetDocId || "").first(),
      ]);
      if (version !== loadVersion.current) return;
      const doc = targetDocId ? docs.find(d => d.id === targetDocId) ?? null : null;
      setDocuments(docs);
      if (targetDocId && !doc) throw new Error("文档已不存在，请选择其他文档。");
      setSelectedDoc(doc); setChunks(chs);
      setConversation(conv ?? null);
      setMessages(conv?.messages.length ? conv.messages : [makeWelcomeMsg()]);
    } catch (error) {
      if (version === loadVersion.current) setLoadError(error instanceof Error ? error.message : "文档加载失败，请重试。");
    } finally {
      if (version === loadVersion.current) setDocumentLoading(false);
    }
  }, []);

  // Initial load from URL param on mount / URL change
  useEffect(() => {
    void loadDataForDoc(docId || null);
    const lifetime = loadVersion;
    const active = activeDocument;
    return () => { ++lifetime.current; active.current = null; };
  }, [docId, loadDataForDoc]);

  // Handle navigation from EvidenceDrawer - load specific doc once
  useEffect(() => {
    if (readerDocId) {
      loadDataForDoc(readerDocId);
      setReaderDocId(null);
    }
  }, [readerDocId, loadDataForDoc, setReaderDocId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "instant" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loadingRef.current || documentLoading || loadError) return;
    const targetKey = selectedDoc?.id || "";
    if (pendingDocuments.current.has(targetKey)) return;
    pendingDocuments.current.add(targetKey);
    const version = loadVersion.current;
    const isCurrent = () => version === loadVersion.current;
    loadingRef.current = true;
    const userMsg: AIMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      content: input.trim(),
      citations: [],
      createdAt: new Date().toISOString(),
    };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    // Ensure we have a conversation object (create one if needed)
    let conv: AIConversation;
    if (conversation) {
      conv = conversation;
    } else {
      conv = {
        id: generateId(),
        documentId: selectedDoc?.id || "",
        messages: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
    // Save user message into the conversation
    const msgsWithUser = [...conv.messages, userMsg];
    setMessages(msgsWithUser);
    conv = { ...conv, messages: msgsWithUser, updatedAt: new Date().toISOString() };
    setConversation(conv);

    let failure: AIMessage | null = null;
    try {
      await db.conversations.put(conv);
      const provider = getAIProvider();
      // Get more chunks to ensure coverage across all documents
      let results = retrieveRelevantChunks(userMsg.content, chunks, 20);
      // Ensure diversity: include at least 1 chunk from each document when in "全部文档" mode
      if (!selectedDoc && documents.length > 1) {
        const seen = new Set(results.map(r => r.chunk.documentId));
        for (const doc of documents) {
          if (!seen.has(doc.id)) {
            const docChunks = chunks.filter(c => c.documentId === doc.id);
            if (docChunks.length > 0) {
              results.push({ chunk: docChunks[0], score: 0.1 });
              seen.add(doc.id);
            }
          }
        }
      }
      const relevantChunks = results.map((r) => r.chunk);
      const relevantDocs = selectedDoc ? [selectedDoc] : documents;

      const response = await provider.chat(
        msgsWithUser.map((m) => ({ role: m.role, content: m.content })),
        { chunks: relevantChunks, documents: relevantDocs }
      );

      const assistantMsg: AIMessage = {
        id: `msg-${Date.now()}-assistant`,
        role: "assistant",
        content: response.content,
        citations: response.citations,
        createdAt: new Date().toISOString(),
      };
      const finalMessages = [...msgsWithUser, assistantMsg];
      conv = { ...conv, messages: finalMessages, updatedAt: new Date().toISOString() };
      await saveResponse(conv, userMsg.content, assistantMsg);
      if (isCurrent()) { setMessages(finalMessages); setConversation(conv); }
    } catch (err) {
      const errorMsg: AIMessage = {
        id: `msg-${Date.now()}-error`,
        role: "assistant",
        content: `抱歉，出错了：${err instanceof Error ? err.message : "未知错误"}。请重试。`,
        citations: [],
        createdAt: new Date().toISOString(),
      };
      failure = errorMsg;
      if (isCurrent()) setMessages([...msgsWithUser, errorMsg]);
    } finally {
      pendingDocuments.current.delete(targetKey);
      if (activeDocument.current === targetKey) {
        setLoading(false); loadingRef.current = false;
        if (!isCurrent()) {
          if (failure) setMessages([...msgsWithUser, failure]);
          else void loadDataForDoc(targetKey || null);
        }
      }
    }
  };

  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteConversation = async () => {
    if (!conversation || loadingRef.current || documentLoading) return;
    if (!window.confirm("确认清除当前对话及其结论和证据？此操作不可撤销。")) return;
    const targetKey = conversation.documentId || "";
    const version = loadVersion.current;
    pendingDocuments.current.add(targetKey);
    loadingRef.current = true;
    setLoading(true);
    setActionError(null);
    try {
      await deleteConversation(conversation.id);
      if (activeDocument.current === targetKey) void loadDataForDoc(targetKey || null);
    } catch {
      if (version === loadVersion.current) setActionError("清除失败，原对话和证据已保留，请重试。");
    } finally {
      pendingDocuments.current.delete(targetKey);
      if (activeDocument.current === targetKey) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  };

  const handleExportConversations = async (format: "json" | "csv") => {
    setActionError(null);
    try {
      const data = await exportConversations(format);
      const url = URL.createObjectURL(new Blob([data.content], { type: data.mime }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `聊天记录_${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); URL.revokeObjectURL(url); }
    } catch {
      setActionError("聊天导出失败，没有生成完整文件，请重试。");
    }
  };

  const handleDownloadDoc = (doc: Document) => {
    // Download the text content of a document
    db.chunks.where("documentId").equals(doc.id).toArray().then((chs) => {
      const text = chs.map((c) => c.content).join("\n\n");
      const blob = new Blob([text], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.fileName.replace(/\.[^.]+$/, "") + ".txt";
      a.click();
      URL.revokeObjectURL(url);
    }).catch(() => {});
  };

  return (
    <div className="flex h-[calc(100vh-3rem)]">
      {/* Left: Document Outline */}
      <div className="w-64 border-r border-border p-4 overflow-y-auto shrink-0 hidden lg:flex flex-col">
        <h3 className="text-sm font-semibold mb-3">文档</h3>
        <div className="space-y-1 flex-1">
          <button
            onClick={() => loadDataForDoc(null)}
            className={cn(
              "w-full text-left px-3 py-2 rounded-md text-sm transition-colors",
              !selectedDoc ? "bg-accent text-accent-foreground font-medium" : "hover:bg-muted text-muted-foreground"
            )}
          >
            全部文档 ({documents.length})
          </button>
          {documents.map((doc) => (
            <div key={doc.id} className="flex items-center group">
              <button
                onClick={() => loadDataForDoc(doc.id)}
                className={cn(
                  "flex-1 text-left px-3 py-2 rounded-md text-sm transition-colors truncate",
                  selectedDoc?.id === doc.id ? "bg-accent text-accent-foreground font-medium" : "hover:bg-muted text-muted-foreground"
                )}
              >
                <FileText className="w-3 h-3 inline mr-1.5" />
                {doc.fileName}
              </button>
              <button
                onClick={() => handleDownloadDoc(doc)}
                className="p-1 rounded hover:bg-muted text-muted-foreground shrink-0"
                title="下载"
              >
                <Download className="w-3 h-3" />
              </button>
              <button
                onClick={async () => {
                  if (pendingDocuments.current.has(doc.id)) return;
                  if (!window.confirm(`确认删除文档 "${doc.fileName}"？\n\n此操作将同时删除相关的对话记录、证据和文本块，且不可撤销。`)) return;
                  const version = loadVersion.current;
                  try {
                    await deleteDocument(doc.id);
                    if (version === loadVersion.current) void loadDataForDoc(null);
                  } catch {
                    if (version === loadVersion.current) setActionError("删除失败，原文档及关联数据已保留，请重试。");
                  }
                }}
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive shrink-0"
                title="删除"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          {documents.length === 0 && (
            <p className="text-xs text-muted-foreground px-3 py-2">暂无文档</p>
          )}
        </div>

        {selectedDoc && chunks.length > 0 && (
          <>
            <h3 className="text-sm font-semibold mt-4 mb-3">章节</h3>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {[...new Set(chunks.map((c) => c.sectionTitle).filter(Boolean))].map((title) => (
                <div key={title} className="px-3 py-1.5 text-xs text-muted-foreground truncate">
                  {title}
                </div>
              ))}
            </div>
          </>
        )}

        {/* Export & Delete buttons */}
        <div className="mt-4 space-y-1 border-t border-border pt-3">
          <div className="flex gap-2">
            <button type="button" onClick={() => void handleExportConversations("json")} className="px-2 py-1 text-xs rounded border hover:bg-muted">导出全部 JSON</button>
            <button type="button" onClick={() => void handleExportConversations("csv")} className="px-2 py-1 text-xs rounded border hover:bg-muted">导出全部 CSV</button>
          </div>
          <p className="text-xs text-muted-foreground">含已保存的对话与引用，不含原始附件或 API 密钥。</p>
          {messages.length > 1 && (
            <>
              <button
                onClick={() => {
                  const docName = selectedDoc?.fileName || "全局对话";
                  // Group messages by date
                  const fmtTime = (iso: string) => {
                    const d = new Date(iso);
                    return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
                  };
                  const fmtDate = (iso: string) => {
                    const d = new Date(iso);
                    return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`;
                  };
                  const msgs = messages.filter(m => m.id !== "welcome");
                  const grouped: Record<string, typeof msgs> = {};
                  for (const m of msgs) {
                    const day = fmtDate(m.createdAt);
                    if (!grouped[day]) grouped[day] = [];
                    grouped[day].push(m);
                  }
                  // Build markdown
                  let md = `# 聊天记录\n\n**文档：** ${docName}\n**导出时间：** ${fmtTime(new Date().toISOString())}\n\n---\n\n`;
                  for (const [day, dayMsgs] of Object.entries(grouped)) {
                    md += `## ${day}\n\n`;
                    for (const m of dayMsgs) {
                      md += `**${m.role === "user" ? "🧑 用户" : "🤖 AI"}**（${fmtTime(m.createdAt)}）\n\n${m.content}\n\n`;
                      if (m.citations?.length) {
                        md += `> 引用来源：${m.citations.length} 条\n\n`;
                      }
                      md += `---\n\n`;
                    }
                  }
                  const blob = new Blob([md], { type: "text/markdown" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `聊天记录_${docName}_${new Date().toISOString().slice(0, 10)}.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground hover:text-foreground rounded-md hover:bg-muted transition-colors"
              >
                <Download className="w-3 h-3" />
                导出当前对话 (Markdown)
              </button>
              <button
                onClick={async () => {
                  const allConvs = await db.conversations.toArray();
                  const allDocs = await db.documents.toArray();
                  const fmtTime = (iso: string) => {
                    const d = new Date(iso);
                    return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
                  };
                  const fmtDate = (iso: string) => {
                    const d = new Date(iso);
                    return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`;
                  };
                  let md = `# 全部聊天记录\n\n**导出时间：** ${fmtTime(new Date().toISOString())}\n\n---\n\n`;
                  for (const c of allConvs) {
                    const doc = allDocs.find(d => d.id === c.documentId);
                    const docName = doc?.fileName || "全局对话";
                    md += `# ${docName}\n\n`;
                    const msgs = c.messages.filter(m => m.id !== "welcome");
                    if (msgs.length === 0) { md += "_（无消息）_\n\n"; continue; }
                    const grouped: Record<string, typeof msgs> = {};
                    for (const m of msgs) {
                      const day = fmtDate(m.createdAt);
                      if (!grouped[day]) grouped[day] = [];
                      grouped[day].push(m);
                    }
                    for (const [day, dayMsgs] of Object.entries(grouped)) {
                      md += `## ${day}\n\n`;
                      for (const m of dayMsgs) {
                        md += `**${m.role === "user" ? "🧑 用户" : "🤖 AI"}**（${fmtTime(m.createdAt)}）\n\n${m.content}\n\n`;
                        md += `---\n\n`;
                      }
                    }
                    md += `\n`;
                  }
                  const blob = new Blob([md], { type: "text/markdown" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `全部聊天记录_${new Date().toISOString().slice(0, 10)}.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground hover:text-foreground rounded-md hover:bg-muted transition-colors"
              >
                <Download className="w-3 h-3" />
                导出全部聊天 (Markdown)
              </button>
              <button
                onClick={handleDeleteConversation}
                className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground hover:text-destructive rounded-md hover:bg-muted transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                清除对话记录
              </button>
            </>
          )}
        </div>
      </div>

      {/* Center: Chat */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn("max-w-3xl", msg.role === "user" ? "ml-auto" : "")}
            >
              <div
                className={cn(
                  "rounded-xl px-4 py-3",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card border border-border"
                )}
              >
                <div className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</div>

                {msg.citations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-border/50">
                    <div className="text-xs text-muted-foreground mb-2 font-medium">来源：</div>
                    <div className="space-y-1.5">
                      {msg.citations.map((cite, idx) => (
                        <button
                          key={cite.id}
                          onClick={() => openEvidenceDrawer({ evidenceId: cite.id })}
                          className="w-full text-left flex items-start gap-2 p-2 rounded-md hover:bg-muted transition-colors group"
                        >
                          <span className="shrink-0 w-5 h-5 rounded bg-primary/10 text-primary text-xs flex items-center justify-center font-medium">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium truncate">{cite.documentName}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              第 {cite.pageNumber || "?"} 页
                              {cite.sectionTitle && ` · ${cite.sectionTitle}`}
                            </div>
                          </div>
                          <span className={cn("shrink-0 text-[10px] px-1.5 py-0.5 rounded-full", getRelationColor(cite.relation))}>
                            {getRelationLabel(cite.relation)}
                          </span>
                          <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {msg.id !== "welcome" && (
                <div className="flex items-center gap-2 mt-1 ml-1">
                  <button
                    onClick={() => handleCopy(msg.content, msg.id)}
                    className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors"
                    title="复制"
                  >
                    {copiedId === msg.id ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              )}
            </motion.div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              思考中...
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {actionError && <p role="alert" className="px-4 py-2 text-destructive">{actionError}</p>}
        {loadError && <p role="alert" className="px-4 py-2 text-destructive">{loadError}</p>}
        {documentLoading && <p role="status" className="px-4 py-2 text-muted-foreground">正在加载文档...</p>}
        {/* Input */}
        <div className="border-t border-border p-4">
          <div className="max-w-3xl mx-auto flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              placeholder={selectedDoc ? `询问 "${selectedDoc.fileName}" 相关内容...` : "询问你的文档..."}
              className="flex-1 px-4 py-2.5 rounded-lg border border-border bg-background text-sm outline-none focus:border-primary/40 transition-colors"
              disabled={loading || documentLoading || !!loadError}
            />
            <button
              aria-label="发送问题"
              onClick={handleSend}
              disabled={!input.trim() || loading || documentLoading || !!loadError}
              className="p-2.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground mt-2 text-center">
            {selectedDoc
              ? `当前文档：${selectedDoc.fileName}（${chunks.length} 个文本块）`
              : `搜索范围：${documents.length} 份文档（${chunks.length} 个文本块）`}
          </p>
        </div>
      </div>
    </div>
  );
}
