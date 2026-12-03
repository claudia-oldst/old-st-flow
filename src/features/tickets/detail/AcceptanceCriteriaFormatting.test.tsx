import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(), functions: { invoke: vi.fn() } },
}));

import { AcceptanceCriteria } from "./AcceptanceCriteria";

function renderEditor(value = "Draft") {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AcceptanceCriteria
        ticketId="t"
        ticketTitle="A ticket"
        epicName={null}
        role="PMBA"
        canEdit
        value={value}
        loading={false}
        error={null}
        onRetry={() => {}}
        onSaved={() => {}}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  return screen.getByRole("textbox") as HTMLTextAreaElement;
}

describe("Acceptance Criteria formatting", () => {
  afterEach(cleanup);

  it("formats the current selection from the toolbar", () => {
    const textarea = renderEditor();
    textarea.focus();
    textarea.setSelectionRange(0, 5);
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    expect(textarea.value).toBe("**Draft**");
  });

  it("formats with a keyboard shortcut", () => {
    const textarea = renderEditor();
    textarea.focus();
    textarea.setSelectionRange(0, 5);
    fireEvent.keyDown(textarea, { key: "i", ctrlKey: true });
    expect(textarea.value).toBe("*Draft*");
  });

  it("continues numbered lists on Enter", () => {
    const textarea = renderEditor("1. First");
    textarea.focus();
    textarea.setSelectionRange(8, 8);
    fireEvent.keyDown(textarea, { key: "Enter" });
    expect(textarea.value).toBe("1. First\n2. ");
  });
});
