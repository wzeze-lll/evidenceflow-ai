import "fake-indexeddb/auto";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EvidenceChain } from "@/pages/EvidenceChain";
import { db } from "@/db/database";

beforeEach(async () => {
  await Promise.all([db.claims.clear(), db.evidences.clear()]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function openPage() {
  render(<MemoryRouter><EvidenceChain /></MemoryRouter>);
}
it("shows an empty workspace without silently inserting demo conclusions", async () => {
  openPage();
  await screen.findByText(/尚未生成任何结论或证据/);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(await db.claims.count()).toBe(0);
});
it("distinguishes a read failure from an empty workspace and can retry", async () => {
  vi.spyOn(db.evidences, "toArray").mockRejectedValueOnce(new Error("read failed"));
  openPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("无法读取本地证据");
  expect(screen.queryByText(/尚未生成任何结论或证据/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "重新读取" }));
  await screen.findByText(/尚未生成任何结论或证据/);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("shows saved conclusions instead of fallback examples", async () => {
  await db.claims.put({
    id: "actual-claim", conversationId: "actual-conversation", content: "本地保存的真实结论",
    confidence: "unverified", evidenceCount: 0, supportCount: 0, contradictCount: 0,
    createdAt: "2026-12-01T00:00:00Z",
  });
  openPage();
  expect((await screen.findAllByText("本地保存的真实结论")).length).toBeGreaterThan(0);
  expect(screen.queryByText(/尚未生成任何结论或证据/)).not.toBeInTheDocument();
});
