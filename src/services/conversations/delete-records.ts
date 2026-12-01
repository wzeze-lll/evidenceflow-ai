import { db } from "@/db/database";

export async function deleteConversation(conversationId: string) {
  await db.transaction("rw", db.conversations, db.claims, db.evidences, async () => {
    const claims = await db.claims.where("conversationId").equals(conversationId).toArray();
    await db.evidences.where("claimId").anyOf(claims.map(c => c.id)).delete();
    await db.claims.bulkDelete(claims.map(c => c.id));
    await db.conversations.delete(conversationId);
  });
}

export async function deleteDocument(documentId: string) {
  await db.transaction("rw", [db.documents, db.chunks, db.conversations, db.claims, db.evidences, db.workspaces], async () => {
    const conversations = await db.conversations.where("documentId").equals(documentId).toArray();
    for (const conversation of conversations) await deleteConversation(conversation.id);
    // Cross-document conclusions may survive, but must not retain stale evidence counts.
    const removed = await db.evidences.where("documentId").equals(documentId).toArray();
    await db.evidences.bulkDelete(removed.map(e => e.id));
    for (const claimId of new Set(removed.map(e => e.claimId).filter((id): id is string => !!id))) {
      const remaining = await db.evidences.where("claimId").equals(claimId).toArray();
      await db.claims.update(claimId, {
        evidenceCount: remaining.length,
        supportCount: remaining.filter(e => e.relation === "support").length,
        contradictCount: remaining.filter(e => e.relation === "contradict").length,
        confidence: "unverified",
      });
    }
    await db.chunks.where("documentId").equals(documentId).delete();
    await db.documents.delete(documentId);
    for (const workspace of await db.workspaces.toArray()) {
      if (workspace.documentIds.includes(documentId)) {
        await db.workspaces.update(workspace.id, { documentIds: workspace.documentIds.filter(id => id !== documentId) });
      }
    }
  });
}
