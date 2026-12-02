import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/utils";
import { EMPTY_FILTERS, type TicketFilters } from "./applyFilters";
import { FilterSections } from "./FilterSections";

vi.mock("@/features/statuses/useStatuses", () => ({
  useStatuses: () => ({ statuses: [{ id: "s1", name: "To Do", color: "#ffffff" }] }),
}));

vi.mock("@/features/epics/useProjectEpics", () => ({
  useProjectEpics: () => ({ epics: [{ id: 7, epic_name: "Onboarding" }] }),
}));

vi.mock("@/features/labels/useLabels", () => ({
  useLabels: () => ({ labels: [
    { id: "used", name: "blocked", color: "coral" },
    { id: "elsewhere", name: "other-project", color: "gold" },
  ], byId: new Map() }),
}));

const projectTickets = vi.hoisted(() => vi.fn());
vi.mock("../useProjectTickets", () => ({ useProjectTickets: projectTickets }));
projectTickets.mockImplementation((projectId: string) => ({
  tickets: projectId === "p1" ? [{ label_ids: ["used"] }, { label_ids: ["used"] }, {}] : [],
}));

function renderFilterSections(overrides: Partial<TicketFilters> = {}) {
  const toggle = vi.fn();
  const filters = { ...EMPTY_FILTERS, ...overrides } as TicketFilters;
  renderWithProviders(
    <FilterSections
      projectId="p1"
      sections={["type", "status", "epic", "version", "labels"]}
      filters={filters}
      toggle={toggle}
      assigneeOptions={[]}
      versionOptions={["v1.0"]}
    />
  );
  return { toggle };
}

const groupHeader = (title: string) =>
  screen.getByRole("button", { name: new RegExp(`^${title}`) });

describe("filter groups", () => {
  afterEach(cleanup);

  it("starts with every group collapsed", () => {
    renderFilterSections();

    expect(groupHeader("Type")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Bug")).not.toBeInTheDocument();
    expect(screen.queryByText("To Do")).not.toBeInTheDocument();
    expect(screen.queryByText("Onboarding")).not.toBeInTheDocument();
  });

  it("reveals a group's options when its header is clicked, and keeps others closed", async () => {
    const { toggle } = renderFilterSections();

    await userEvent.click(groupHeader("Type"));

    expect(groupHeader("Type")).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Bug")).toBeInTheDocument();
    expect(screen.queryByText("To Do")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Bug" }));
    expect(toggle).toHaveBeenCalledWith("types", "Bug");
  });

  it("shows how many options are selected while the group stays collapsed", () => {
    renderFilterSections({ types: ["Bug", "CR"], epicIds: ["7"] });

    expect(groupHeader("Type")).toHaveTextContent("2");
    expect(groupHeader("Epic")).toHaveTextContent("1");
    expect(screen.queryByText("Bug")).not.toBeInTheDocument();
  });

  it("only offers labels attached to this project's tickets, without duplicates", async () => {
    const { toggle } = renderFilterSections();
    await userEvent.click(groupHeader("Labels"));

    expect(projectTickets).toHaveBeenCalledWith("p1");
    expect(screen.getAllByRole("button", { name: "#blocked" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "#other-project" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "#blocked" }));
    expect(toggle).toHaveBeenCalledWith("labelIds", "used");
  });

  it("keeps the no-labels filter available when the project has no used labels", async () => {
    projectTickets.mockReturnValueOnce({ tickets: [] });
    renderFilterSections();
    await userEvent.click(groupHeader("Labels"));
    expect(screen.queryByRole("button", { name: "#blocked" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "No labels" })).toBeInTheDocument();
  });
});
