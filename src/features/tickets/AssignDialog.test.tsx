import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "PMBA" as string,
  apply: vi.fn(),
  plans: [] as Array<{ ticketId: string; discipline: "FE" | "BE"; plan: { remove: []; add: null; planned?: string | null } }>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: () => {
          const result = Promise.resolve({ data: table === "project_members" ? [] : { github_repo_url: "repo" } });
          return Object.assign(result, {
            maybeSingle: () => Promise.resolve({ data: { github_repo_url: "repo" } }),
          });
        },
      }),
    }),
  },
}));
vi.mock("@/features/team/useProjectRole", () => ({ useProjectRole: () => mocks.role }));
vi.mock("@/features/sprints/roadmap/useRoadmapMutations", () => ({ useRoadmapMutations: () => ({ apply: mocks.apply }) }));
vi.mock("@/features/tickets/assign/useAssignSprintPlans", () => ({
  useAssignSprintPlans: () => ({
    sprints: [{ id: "s1", sprint_number: 1, start_date: "2026-12-01", end_date: "2026-12-14" }],
    selections: { FE: { sprintId: "s1", state: "planned" }, BE: { sprintId: "s1", state: "planned" } },
    allowNone: { FE: true, BE: true },
    setSelection: vi.fn(), plans: mocks.plans, closedSprints: [], loading: false, error: null, canApply: true, invalidate: vi.fn(),
  }),
}));
vi.mock("@/features/github/GithubRepoPrompt", () => ({ GithubRepoPrompt: () => null }));
vi.mock("@/features/tickets/assign/SprintPlanPicker", () => ({
  SprintPlanPicker: ({ discipline }: { discipline: "FE" | "BE" }) => (
    <div data-testid={`${discipline}-sprint-plan`} aria-label={`${discipline === "FE" ? "Frontend" : "Backend"} sprint`} />
  ),
}));
vi.mock("@/features/tickets/assign/SlotPicker", () => ({
  SlotPicker: ({ label, beforeMembers }: { label: string; beforeMembers?: React.ReactNode }) => (
    <section aria-label={`${label} section`}><span>{label}</span>{beforeMembers}</section>
  ),
}));

import { AssignDialog } from "./AssignDialog";

const props = {
  open: true,
  onOpenChange: vi.fn(),
  ticketId: "t1",
  projectId: "p1",
  current: [],
  onSaved: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = "PMBA";
  mocks.plans = [];
  mocks.apply.mockResolvedValue(true);
});
afterEach(cleanup);

async function setup(options: Partial<Parameters<typeof AssignDialog>[0]> = {}) {
  await act(async () => {
    render(<AssignDialog {...props} {...options} />);
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("Assign dialog sprint planning permissions", () => {
  it.each(["PMBA", "Operations", "Director"])("%s sees independent FE and BE sprint controls", async (role) => {
    mocks.role = role;
    await setup();
    expect(screen.getByLabelText("Frontend sprint")).toBeInTheDocument();
    expect(screen.getByLabelText("Backend sprint")).toBeInTheDocument();
    expect(screen.getByLabelText("Frontend section")).toContainElement(screen.getByTestId("FE-sprint-plan"));
    expect(screen.getByLabelText("Backend section")).toContainElement(screen.getByTestId("BE-sprint-plan"));
  });

  it("QA can still assign people but cannot edit sprint plans", async () => {
    mocks.role = "QA";
    await setup();
    expect(screen.getByLabelText("Frontend section")).toBeInTheDocument();
    expect(screen.getByLabelText("Backend section")).toBeInTheDocument();
    expect(screen.queryByLabelText("Frontend sprint")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Backend sprint")).not.toBeInTheDocument();
  });

  it("does not show development sprint controls on Proj tickets", async () => {
    await setup({ ticketType: "Proj" });
    expect(screen.getByLabelText("Team members section")).toBeInTheDocument();
    expect(screen.queryByTestId("FE-sprint-plan")).not.toBeInTheDocument();
    expect(screen.queryByTestId("BE-sprint-plan")).not.toBeInTheDocument();
  });

  it("saves changed sprint plans through the existing sprint mutation", async () => {
    const onSaved = vi.fn();
    const onOpenChange = vi.fn();
    mocks.plans = [{ ticketId: "t1", discipline: "FE", plan: { remove: [], add: null, planned: "s1" } }];
    await setup({ onSaved, onOpenChange });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.apply).toHaveBeenCalledWith(mocks.plans, "FE sprint plan updated"));
    expect(onSaved).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
