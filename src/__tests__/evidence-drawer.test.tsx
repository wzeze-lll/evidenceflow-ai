import "fake-indexeddb/auto";
import { beforeEach,afterEach,it,expect,vi } from "vitest";
import { render,screen,act,cleanup,waitFor } from "@testing-library/react";
import { EvidenceDrawer } from "@/components/layout/EvidenceDrawer";
import { useAppStore } from "@/stores/app-store";
import { db } from "@/db/database";
import type { Evidence } from "@/types";
const rows:Evidence[]=["a","b"].map(id=>({id,claimId:`claim-${id}`,citationId:id,documentId:id,documentName:`${id}.txt`,text:`${id} 引用`,relation:"uncertain",createdAt:`2026-12-0${id==="a"?1:2}`}));
beforeEach(async()=>{
  await db.evidences.clear();await db.chunks.clear();await db.evidences.bulkPut(rows);
  useAppStore.setState({evidenceDrawerOpen:true,evidenceDrawerData:null});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it("loads recent evidence without relying on a nonexistent date index",async()=>{
  render(<EvidenceDrawer/>);await screen.findByText("b.txt");expect(screen.getByText("a.txt")).toBeInTheDocument();
});
it("does not replace the current evidence with a late previous query",async()=>{
  let finish!: (value:Evidence)=>void;
  const pending=new Promise<Evidence>(resolve=>{finish=resolve;});
  vi.spyOn(db.evidences,"get").mockImplementationOnce(()=>pending as ReturnType<typeof db.evidences.get>);
  useAppStore.setState({evidenceDrawerData:{evidenceId:"a"}});
  render(<EvidenceDrawer/>);await waitFor(()=>expect(db.evidences.get).toHaveBeenCalled());
  act(()=>useAppStore.setState({evidenceDrawerData:{evidenceId:"b"}}));
  await screen.findByText("b.txt");await act(async()=>{finish(rows[0]);});
  expect(screen.queryByText("a.txt")).not.toBeInTheDocument();expect(screen.getByText("b.txt")).toBeInTheDocument();
});
