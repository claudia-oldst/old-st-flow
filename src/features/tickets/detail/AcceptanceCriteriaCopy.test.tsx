import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), functions: { invoke: vi.fn() } } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { AcceptanceCriteria } from "./AcceptanceCriteria";

function renderAc(value: string | null) {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(<QueryClientProvider client={new QueryClient()}><AcceptanceCriteria ticketId="t" ticketTitle="A ticket" epicName={null} role="PMBA" canEdit
    value={value} loading={false} error={null} onRetry={() => {}} onSaved={() => {}} /></QueryClientProvider>);
  return writeText;
}

describe("acceptance criteria copy buttons", () => {
  afterEach(cleanup);
  it("copies the saved criteria text from the box", async () => {
    const writeText = renderAc("- Given a user\n- Then it works");
    fireEvent.click(screen.getByRole("button", { name: "Copy acceptance criteria" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("- Given a user\n- Then it works"));
  });
  it("keeps the info button copying the AI prompt", async () => {
    const writeText = renderAc("Saved");
    fireEvent.click(screen.getByRole("button", { name: "Copy AI prompt for NotebookLM / ChatGPT" }));
    await waitFor(() => expect(writeText.mock.calls[0][0]).toContain("Ticket: A ticket"));
  });
  it("shows no criteria copy button when nothing is saved", () => {
    renderAc(null);
    expect(screen.queryByRole("button", { name: "Copy acceptance criteria" })).toBeNull();
  });
});
