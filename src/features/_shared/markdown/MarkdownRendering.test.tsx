import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MarkdownView } from "@/features/tickets/detail/MarkdownView";
import { CommentMarkdown } from "@/features/comments/DiscussionMarkdown";

describe("shared Markdown highlighting", () => {
  afterEach(cleanup);

  it("renders highlighted Acceptance Criteria text", () => {
    render(<MarkdownView source="Please ==focus here==" />);
    expect(screen.getByText("focus here").tagName).toBe("MARK");
  });

  it("renders the same highlighting in Discussion messages", () => {
    render(<CommentMarkdown source="Please ==focus here==" />);
    expect(screen.getByText("focus here").tagName).toBe("MARK");
  });

  it("does not transform highlight markers inside inline code", () => {
    render(<MarkdownView source="Use `==literal==` syntax" />);
    expect(screen.getByText("==literal==").tagName).toBe("CODE");
    expect(document.querySelector("mark")).toBeNull();
  });

  it("renders numbered Discussion lists", () => {
    const { container } = render(<CommentMarkdown source={"1. First\n2. Second"} />);
    expect(container.querySelectorAll("ol li")).toHaveLength(2);
  });
});
