import { describe, it, expect } from "vitest";
import { canLink, parentTypesFor, childTypesFor } from "./linkRules";

describe("ticket link rules", () => {
  it("Feedback can have a normal ticket as parent", () => {
    expect(canLink("Feedback", "Bug")).toBe(true);
    expect(canLink("Feedback", "Standard")).toBe(true);
  });
  it("Feedback can have a Feedback parent", () => {
    expect(canLink("Feedback", "Feedback")).toBe(true);
  });
  it("Feedback can have normal or Feedback children", () => {
    expect(childTypesFor("Feedback")).toEqual(["Standard", "Bug", "CR", "Feedback"]);
  });
  it("normal tickets can take Feedback as parent", () => {
    expect(parentTypesFor("Bug")).toContain("Feedback");
  });
  it("Bug still cannot parent a normal ticket", () => {
    expect(canLink("Standard", "Bug")).toBe(false);
  });
  it("Proj never links", () => {
    expect(canLink("Feedback", "Proj")).toBe(false);
  });
});

import { canCreateBugChild } from "./linkRules";
describe("canCreateBugChild", () => {
  it("allows Bug children under Standard, CR, Bug and Feedback", () => {
    expect(canCreateBugChild("Standard")).toBe(true);
    expect(canCreateBugChild("CR")).toBe(true);
    expect(canCreateBugChild("Bug")).toBe(true);
    expect(canCreateBugChild("Feedback")).toBe(true);
    expect(canCreateBugChild("Proj")).toBe(false);
  });
});

describe("symmetric parent and child choices", () => {
  const allTypes = ["Standard", "Bug", "CR", "Feedback", "Proj"];
  const allowedChildren = {
    Standard: ["Standard", "Bug", "CR", "Feedback"],
    CR: ["Standard", "Bug", "CR", "Feedback"],
    Feedback: ["Standard", "Bug", "CR", "Feedback"],
    Bug: ["Bug", "Feedback"],
    Proj: [],
  };

  it.each(Object.entries(allowedChildren))("%s offers exactly its allowed child types", (parent, children) => {
    expect(childTypesFor(parent)).toEqual(children);
  });

  for (const [parent, children] of Object.entries(allowedChildren)) {
    it.each(allTypes)(`${parent} as parent of %s follows the same rule in both pickers`, (child) => {
      const expected = children.includes(child);
      expect(canLink(child, parent)).toBe(expected);
      expect(parentTypesFor(child).some((type) => type === parent)).toBe(expected);
      expect(childTypesFor(parent).some((type) => type === child)).toBe(expected);
    });
  }
});
