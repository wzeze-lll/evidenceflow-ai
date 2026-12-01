import { db } from "@/db/database";
import { generateId } from "@/lib/utils";
import type { AIConversation, AIMessage } from "@/types";

/** Keep the answer and its evidence together: a storage failure rolls back all three tables. */
export async function saveResponse(conversation: AIConversation, question: string, answer: AIMessage) {
  await db.transaction("rw", db.conversations, db.claims, db.evidences, async () => {
    if (!await db.conversations.get(conversation.id)) {
      throw new Error("原对话已被删除，本次回答未保存。请重新开始对话。");
    }
    await db.conversations.put(conversation);
    if (!answer.citations.length) return;
    const claimId = generateId();
    const supportCount = answer.citations.filter(c => c.relation === "support").length;
    const contradictCount = answer.citations.filter(c => c.relation === "contradict").length;
    await db.claims.put({
      id: claimId, conversationId: conversation.id,
      content: `**问题：** ${question}\n\n**回答：** ${answer.content}`,
      confidence: supportCount > 0 ? "medium" : "low",
      evidenceCount: answer.citations.length, supportCount, contradictCount,
      createdAt: new Date().toISOString(),
    });
    await db.evidences.bulkPut(answer.citations.map(cite => ({
      id: cite.id, claimId, citationId: cite.id, documentId: cite.documentId,
      documentName: cite.documentName, text: cite.text, pageNumber: cite.pageNumber,
      sectionTitle: cite.sectionTitle, relation: cite.relation,
      createdAt: new Date().toISOString(),
    })));
  });
}
