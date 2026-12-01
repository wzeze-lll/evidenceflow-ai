import "fake-indexeddb/auto";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DocumentLibrary } from "@/pages/DocumentLibrary";
import { db } from "@/db/database";

beforeEach(async () => { for (const table of db.tables) await table.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("releases upload controls after a duplicate-check read failure and permits retry", async () => {
  const view = render(<MemoryRouter><DocumentLibrary /></MemoryRouter>);
  const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  expect(input).toBeDefined();
  vi.spyOn(db.documents, "filter").mockImplementationOnce(() => { throw new Error("存储暂不可用"); });
  fireEvent.change(input, { target: { files: [new File(["导入正文"], "retry.txt")] } });
  await screen.findByText(/存储暂不可用/);
  await waitFor(() => expect(input).toBeEnabled());
  fireEvent.change(input, { target: { files: [new File(["导入正文"], "retry.txt")] } });
  await waitFor(async () => {
    const saved = await db.documents.toArray();
    expect(saved).toHaveLength(1);
    expect(saved[0].parseStatus).toBe("ready");
  });
  expect(await db.chunks.count()).toBe(1);
  await waitFor(() => expect(input).toBeEnabled());
});
