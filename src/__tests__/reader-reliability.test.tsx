import "fake-indexeddb/auto";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor, act, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AIReader } from "@/pages/AIReader";
import { db } from "@/db/database";
import { useAppStore } from "@/stores/app-store";
import { deleteConversation } from "@/services/conversations/delete-records";
import { saveResponse } from "@/services/conversations/save-response";
import type { AIMessage, AIConversation, Document } from "@/types";
const { chat } = vi.hoisted(() => ({ chat: vi.fn() }));
vi.mock("@/services/ai/provider", () => ({ getAIProvider: () => ({ chat }) }));
vi.mock("@/services/conversations/delete-records", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/conversations/delete-records")>();
  return { ...actual, deleteConversation: vi.fn(actual.deleteConversation) };
});
const docs: Document[] = ["a", "b"].map(id => ({ id, fileName: `${id}.txt`, workspaceId: "w", fileType: "txt", fileSize: 1, pageCount: 1, wordCount: 1, parseStatus: "ready", tags: [], isFavorite: false, keywords: [], chunkCount: 1, createdAt: "", updatedAt: "" }));
beforeEach(async () => {
  chat.mockReset().mockResolvedValue({content:"成功回答",citations:[]});
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore.setState({readerDocId:null});
  await Promise.all([db.documents.clear(),db.chunks.clear(),db.conversations.clear(),db.claims.clear(),db.evidences.clear()]);
  await db.documents.bulkPut(docs);
  await db.chunks.bulkPut(docs.map(d=>({id:`c-${d.id}`,documentId:d.id,content:`${d.id} 原文`,position:0,keywords:[],createdAt:""})));
});
afterEach(() => { cleanup();vi.restoreAllMocks(); });
async function start(path="/reader?doc=a") {
  render(<MemoryRouter initialEntries={[path]}><AIReader /></MemoryRouter>);
  await waitFor(()=>expect(screen.getByRole("textbox")).toBeEnabled());
}
function send(text:string) {
  fireEvent.change(screen.getByRole("textbox"),{target:{value:text}});
  fireEvent.click(screen.getByRole("button",{name:"发送问题"}));
}
it("recovers the send control when saving the user message fails",async()=>{
  await start();vi.spyOn(db.conversations,"put").mockRejectedValueOnce(new Error("存储空间不足"));
  send("问题一");await screen.findByText(/存储空间不足/);
  expect(screen.getByRole("textbox")).toBeEnabled();expect(chat).not.toHaveBeenCalled();
  send("问题二");await screen.findByText("成功回答");expect(chat).toHaveBeenCalledTimes(1);
});
it("stores a late answer under its original document without replacing the current conversation",async()=>{
  let finish!: (r:{content:string;citations:[]})=>void;
  chat.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  await start();send("A的问题");await waitFor(()=>expect(chat).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button",{name:"b.txt"}));
  await waitFor(()=>expect(screen.getByPlaceholderText('询问 "b.txt" 相关内容...')).toBeEnabled());
  send("B的问题");await screen.findByText("成功回答");
  await act(async()=>{finish({content:"A的延迟回答",citations:[]});});
  await waitFor(async()=>expect((await db.conversations.where("documentId").equals("a").first())?.messages.at(-1)?.content).toBe("A的延迟回答"));
  expect(screen.queryByText("A的延迟回答")).not.toBeInTheDocument();
  expect(screen.getByText("成功回答")).toBeInTheDocument();
});
it("keeps a drawer navigation request selected after clearing the request flag",async()=>{
  useAppStore.setState({readerDocId:"b"});
  await start("/reader");
  await waitFor(()=>expect(screen.getByPlaceholderText('询问 "b.txt" 相关内容...')).toBeEnabled());
  expect(useAppStore.getState().readerDocId).toBeNull();
});
it("blocks sending when the requested document no longer exists",async()=>{
  render(<MemoryRouter initialEntries={["/reader?doc=absent"]}><AIReader /></MemoryRouter>);
  await screen.findByRole("alert");expect(screen.getByRole("textbox")).toBeDisabled();
});
it("rolls back answer and claim if writing evidence fails",async()=>{
  const user:AIMessage={id:"u",role:"user",content:"question",citations:[],createdAt:""};
  const answer:AIMessage={id:"r",role:"assistant",content:"answer",createdAt:"",citations:[{id:"cite",chunkId:"c-a",documentId:"a",documentName:"a.txt",text:"a 原文",relation:"uncertain"}]};
  const conv:AIConversation={id:"conv",documentId:"a",messages:[user],createdAt:"",updatedAt:""};
  await db.conversations.put(conv);
  vi.spyOn(db.evidences,"bulkPut").mockRejectedValueOnce(new Error("write failure"));
  await expect(saveResponse({...conv,messages:[user,answer]},"question",answer)).rejects.toThrow("write failure");
  expect((await db.conversations.get("conv"))?.messages).toHaveLength(1);
  expect(await db.claims.count()).toBe(0);expect(await db.evidences.count()).toBe(0);
  await saveResponse({...conv,messages:[user,answer]},"question",answer);
  expect((await db.conversations.get("conv"))?.messages).toHaveLength(2);
  expect(await db.claims.count()).toBe(1);expect((await db.evidences.get("cite"))?.documentId).toBe("a");
});

it("ignores a document load that finishes after a newer selection",async()=>{
  await start("/reader");
  let finish!: (docs:Document[])=>void;
  vi.spyOn(db.documents,"toArray").mockImplementationOnce(()=>new Promise<Document[]>(resolve=>{finish=resolve;}) as ReturnType<typeof db.documents.toArray>);
  fireEvent.click(screen.getByRole("button",{name:"a.txt"}));
  fireEvent.click(screen.getByRole("button",{name:"b.txt"}));
  await waitFor(()=>expect(screen.getByPlaceholderText('询问 "b.txt" 相关内容...')).toBeEnabled());
  await act(async()=>{finish(docs);});
  expect(screen.getByPlaceholderText('询问 "b.txt" 相关内容...')).toBeEnabled();
});

it("prevents overlapping sends after switching away and back to a pending document",async()=>{
  let finish!: (r:{content:string;citations:[]})=>void;
  chat.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  await start();send("A的问题");await waitFor(()=>expect(chat).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button",{name:"b.txt"}));
  await waitFor(()=>expect(screen.getByPlaceholderText('询问 "b.txt" 相关内容...')).toBeEnabled());
  fireEvent.click(screen.getByRole("button",{name:"a.txt"}));
  await waitFor(()=>expect(screen.getByPlaceholderText('询问 "a.txt" 相关内容...')).toBeDisabled());
  await act(async()=>{finish({content:"A完成",citations:[]});});
  await screen.findByText("A完成");
  expect(screen.getByRole("textbox")).toBeEnabled();expect(chat).toHaveBeenCalledTimes(1);
});

it("keeps the active document visible when clearing another conversation finishes late", async () => {
  await start();send("保存的问题");await screen.findByText("成功回答");
  vi.spyOn(window,"confirm").mockReturnValue(true);
  let finish!:()=>void;
  const actual = await vi.importActual<typeof import("@/services/conversations/delete-records")>("@/services/conversations/delete-records");
  vi.mocked(deleteConversation).mockImplementationOnce(id => new Promise<void>(resolve => { finish = resolve; }).then(() => actual.deleteConversation(id)));
  fireEvent.click(screen.getByRole("button",{name:"清除对话记录"}));
  fireEvent.click(screen.getByRole("button",{name:"b.txt"}));
  await waitFor(()=>expect(screen.getByPlaceholderText('询问 "b.txt" 相关内容...')).toBeEnabled());
  await act(async()=>{ finish(); });
  await waitFor(async()=>expect(await db.conversations.count()).toBe(0));
  expect(screen.getByPlaceholderText('询问 "b.txt" 相关内容...')).toBeEnabled();
  expect(screen.queryByText("成功回答")).not.toBeInTheDocument();
});
