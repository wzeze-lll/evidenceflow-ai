import { db } from "@/db/database";

// Quote every CSV field and neutralize spreadsheet formula prefixes.
function csvCell(value: unknown): string {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+@-]/.test(text) || /^[\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportConversations(format: "json" | "csv") {
  const conversations = await db.transaction("r", db.conversations, db.documents, async () => {
    const docs = new Map((await db.documents.toArray()).map(d => [d.id, d.fileName]));
    const rows = await db.conversations.toArray();
    return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)).map(row => ({
      ...row,
      documentName: row.documentId ? docs.get(row.documentId) ?? "来源文档已删除" : "全局对话",
      messages: row.messages.filter(message => message.id !== "welcome"),
    }));
  });
  if (format === "json") {
    return {
      content: JSON.stringify({ format: "evidenceflow-conversations", version: 1, exportedAt: new Date().toISOString(), includesOriginalFiles: false, conversations }, null, 2),
      mime: "application/json;charset=utf-8",
    };
  }
  const header = ["conversation_id", "document_id", "document_name", "message_id", "role", "created_at", "content", "citations_json"];
  const rows = conversations.flatMap(c => c.messages.map(m => [c.id, c.documentId, c.documentName, m.id, m.role, m.createdAt, m.content, JSON.stringify(m.citations)]));
  return { content: "\uFEFF" + [header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n", mime: "text/csv;charset=utf-8" };
}
