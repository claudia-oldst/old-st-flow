import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { hasPmbaRights } from "@/lib/types";

const actions = vi.hoisted(() => ({ busy: false, setStatus: vi.fn(), setEpic: vi.fn(), setFeStatus: vi.fn(), setBeStatus: vi.fn(), setVersion: vi.fn(), doDelete: vi.fn() }));
vi.mock("./bulk-actions/useBulkTicketActions", () => ({ useBulkTicketActions: () => actions }));
vi.mock("@/features/statuses/useStatuses", () => ({ useStatuses: () => ({ statuses: [{ id: "review", name: "Review", color: "" }] }) }));
vi.mock("@/features/epics/useProjectEpics", () => ({ useProjectEpics: () => ({ epics: [{ id: 7, epic_name: "Checkout" }] }) }));
vi.mock("@/features/tickets/BulkAssignDialog", () => ({ BulkAssignDialog: () => null }));
vi.mock("@/features/labels/BulkLabelPopover", () => ({ BulkLabelPopover: () => null }));
import { BulkActionsBar } from "./BulkActionsBar";

describe("merged Roadmap bulk action rights", () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
  afterEach(cleanup);
  it.each(["PMBA", "Operations", "Director"])("allows %s to change Epic and sprint cells", async (role) => {
    const onSet = vi.fn();
    render(<BulkActionsBar projectId="p1" selectedIds={["t1", "t2"]} onClear={vi.fn()} canEdit={hasPmbaRights(role)} canEditStatus roadmap={{ sprintNumber: 3, onSet }} />);
    fireEvent.click(screen.getByRole("button", { name: "Epic" }));
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    expect(actions.setEpic).toHaveBeenCalledWith(7);
    fireEvent.click(screen.getByRole("button", { name: /Set to/ }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "committed" })); });
    expect(onSet).toHaveBeenCalledWith("both", "committed");
    expect(actions.doDelete).not.toHaveBeenCalled();
  });
  it.each(["Frontend", "Backend", "QA", "Design"])("keeps %s status rights without planning, assigning or Epic rights", (role) => {
    const onSet = vi.fn();
    render(<BulkActionsBar projectId="p1" selectedIds={["t1"]} onClear={vi.fn()} canEdit={hasPmbaRights(role)} canEditStatus roadmap={{ sprintNumber: 3, onSet }} />);
    expect(screen.queryByRole("button", { name: "Assign" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Epic" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Set to/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Status" }));
    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    expect(actions.setStatus).toHaveBeenCalledWith("review");
    fireEvent.click(screen.getByRole("button", { name: "FE" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(actions.setFeStatus).toHaveBeenCalledWith("done");
    expect(onSet).not.toHaveBeenCalled();
    expect(actions.setEpic).not.toHaveBeenCalled();
  });
  it("retains the selected sprint discipline across remounts", async () => {
    const onSet = vi.fn();
    const props = { projectId: "p1", selectedIds: ["t1"], onClear: vi.fn(), canEdit: true, roadmap: { sprintNumber: 3, onSet } };
    const view = render(<BulkActionsBar {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Sprint discipline/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "BE" }));
    view.unmount();
    render(<BulkActionsBar {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Set to/ }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planned" })); });
    expect(onSet).toHaveBeenCalledWith("BE", "planned");
  });
  it("does not apply sprint actions without a working sprint", () => {
    const onSet = vi.fn();
    render(<BulkActionsBar projectId="p1" selectedIds={["t1"]} onClear={vi.fn()} canEdit roadmap={{ sprintNumber: undefined, onSet }} />);
    fireEvent.click(screen.getByRole("button", { name: /Set to/ }));
    expect(onSet).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Set to/ })).toBeDisabled();
  });
});