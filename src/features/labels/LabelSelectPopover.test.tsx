import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/utils";
import { LabelSelectPopover } from "./LabelSelectPopover";
import { LABEL_PALETTE } from "./labelUtils";

// jsdom lacks these; the command list uses them.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};

const createLabel = vi.fn();
vi.mock("./useLabels", () => ({
  useLabels: () => ({
    labels: [{ id: "l1", name: "blocked", color: LABEL_PALETTE[0] }],
    byId: new Map(),
    createLabel,
  }),
}));

function setup(selected: string[] = []) {
  const onToggle = vi.fn();
  renderWithProviders(
    <LabelSelectPopover selectedIds={selected} onToggle={onToggle}>
      <button type="button">Labels</button>
    </LabelSelectPopover>,
  );
  return { onToggle, user: userEvent.setup() };
}

describe("label picker", () => {
  afterEach(() => { cleanup(); createLabel.mockReset(); });

  it("toggles an existing label without closing", async () => {
    const { onToggle, user } = setup(["l1"]);
    await user.click(screen.getByRole("button", { name: "Labels" }));
    await user.click(screen.getByRole("option", { name: /#blocked/ }));
    expect(onToggle).toHaveBeenCalledWith("l1", false);
    expect(screen.getByPlaceholderText("Search or create label…")).toBeInTheDocument();
  });

  it("offers create only for a new name, with an unused colour, then adds it to the ticket", async () => {
    createLabel.mockResolvedValue({ id: "l2", name: "urgent", color: LABEL_PALETTE[1] });
    const { onToggle, user } = setup();
    await user.click(screen.getByRole("button", { name: "Labels" }));
    const input = screen.getByPlaceholderText("Search or create label…");
    await user.type(input, "#Blocked");
    expect(screen.queryByText(/Create "/)).not.toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "urgent");
    await user.click(screen.getByRole("option", { name: 'Create "#urgent"' }));
    await user.click(screen.getByRole("button", { name: "Create label" }));
    await waitFor(() => expect(onToggle).toHaveBeenCalledWith("l2", true));
    expect(createLabel).toHaveBeenCalledWith("urgent", LABEL_PALETTE[1]);
  });
});
