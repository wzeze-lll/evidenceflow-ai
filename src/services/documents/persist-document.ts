import { db } from "@/db/database";
import { generateId } from "@/lib/utils";
import type { Document, DocumentChunk } from "@/types";

export async function persistDocument(pendingId: string, document: Document, chunks: DocumentChunk[]) {
  return db.transaction("rw", db.documents, db.chunks, db.workspaces, db.activityLogs, async () => {
    if (!await db.documents.get(pendingId)) throw new Error("导入已取消，文档没有保存。");
    const duplicate = await db.documents.filter(d => d.id !== pendingId && d.fileName === document.fileName && d.parseStatus !== "parsing").first();
    if (duplicate) throw new Error(`文件已存在：${document.fileName}`);
    let workspace = (await db.workspaces.toArray()).find(w => !w.isDemo);
    const now = new Date().toISOString();
    if (!workspace) {
      workspace = { id: generateId(), name: "默认工作区", description: "默认工作区", documentIds: [], isDemo: false, createdAt: now, updatedAt: now };
    }
    const saved = { ...document, workspaceId: workspace.id };
    await db.workspaces.put({ ...workspace, documentIds: [...new Set([...workspace.documentIds, saved.id])], updatedAt: now });
    await db.documents.delete(pendingId);
    await db.documents.put(saved);
    await db.chunks.bulkPut(chunks);
    await db.activityLogs.put({ id: generateId(), action: "uploaded_document", entityType: "document", entityId: saved.id, entityName: saved.fileName, timestamp: now, details: `上传并解析完成：${chunks.length} 文本块` });
    return saved;
  });
}
