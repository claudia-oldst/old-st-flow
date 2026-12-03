import { describe, expect, it } from "vitest";
import { continueMarkdownList, formatMarkdown, markdownFormatForShortcut } from "./markdownFormatting";

const shortcut = (key: string, shiftKey = false) => ({
  key,
  metaKey: false,
  ctrlKey: true,
  shiftKey,
  altKey: false,
});

describe("Markdown formatting", () => {
  it("wraps selected text in bold markers and keeps the text selected", () => {
    expect(formatMarkdown("hello world", 0, 5, "bold")).toEqual({
      value: "**hello** world",
      selectionStart: 2,
      selectionEnd: 7,
    });
  });

  it("inserts replaceable placeholder text when there is no selection", () => {
    expect(formatMarkdown("", 0, 0, "italic")).toEqual({
      value: "*italic text*",
      selectionStart: 1,
      selectionEnd: 12,
    });
  });

  it("uses Markdown highlight markers", () => {
    expect(formatMarkdown("focus", 0, 5, "highlight").value).toBe("==focus==");
  });

  it("inserts a link and selects its URL for replacement", () => {
    const change = formatMarkdown("old.st", 0, 6, "link");
    expect(change.value).toBe("[old.st](https://)");
    expect(change.value.slice(change.selectionStart, change.selectionEnd)).toBe("https://");
  });

  it("numbers every selected line", () => {
    expect(formatMarkdown("first\nsecond", 0, 12, "orderedList").value).toBe("1. first\n2. second");
  });

  it("removes an existing list prefix when the same list format is applied again", () => {
    expect(formatMarkdown("- first\n- second", 0, 15, "bulletList").value).toBe("first\nsecond");
  });

  it("wraps a code block and selects its contents", () => {
    const change = formatMarkdown("const ok = true", 0, 15, "codeBlock");
    expect(change.value).toBe("```\nconst ok = true\n```");
    expect(change.value.slice(change.selectionStart, change.selectionEnd)).toBe("const ok = true");
  });

  it("places fenced code blocks on their own lines", () => {
    expect(formatMarkdown("before code after", 7, 11, "codeBlock").value).toBe(
      "before \n```\ncode\n```\n after",
    );
  });

  it("supports the Slack-inspired keyboard mappings", () => {
    expect(markdownFormatForShortcut(shortcut("b"))).toBe("bold");
    expect(markdownFormatForShortcut(shortcut("h", true))).toBe("highlight");
    expect(markdownFormatForShortcut(shortcut("&", true))).toBe("orderedList");
    expect(markdownFormatForShortcut(shortcut("e", true))).toBe("codeBlock");
    expect(markdownFormatForShortcut(shortcut("b", false))).toBe("bold");
  });
});

describe("Markdown list continuation", () => {
  it("adds the next numbered item on Enter", () => {
    expect(continueMarkdownList("1. first", 8, 8)).toEqual({
      value: "1. first\n2. ",
      selectionStart: 12,
      selectionEnd: 12,
    });
  });

  it("continues a bulleted item", () => {
    expect(continueMarkdownList("- first", 7, 7)?.value).toBe("- first\n- ");
  });

  it("exits the list when Enter is pressed on an empty item", () => {
    expect(continueMarkdownList("- first\n- ", 10, 10)).toEqual({
      value: "- first\n",
      selectionStart: 8,
      selectionEnd: 8,
    });
  });

  it("does not intercept Enter outside a list", () => {
    expect(continueMarkdownList("plain text", 10, 10)).toBeNull();
  });
});
