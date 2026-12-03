import { Editor } from "@tiptap/core";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { formatRichText, handleRichEnter, needsMarkdownSource, richTextExtensions, safeEditorHref } from "./richTextExtensions";
import { installEditorTestGeometry } from "./editorTestUtils";

const editors: Editor[] = [];
function makeEditor(content: string) {
  const editor = new Editor({ extensions: richTextExtensions(), content, contentType: "markdown" });
  editors.push(editor);
  editor.commands.setTextSelection(editor.state.doc.content.size - 1);
  return editor;
}
beforeAll(installEditorTestGeometry);
afterEach(() => editors.splice(0).forEach((editor) => editor.destroy()));

describe("live Markdown round trips", () => {
  it("preserves bold, italic, strike, highlight and code", () => {
    const editor = makeEditor("**bold** *italic* ~~removed~~ ==focus== `retry()`");
    expect(editor.getMarkdown()).toBe("**bold** *italic* ~~removed~~ ==focus== `retry()`");
  });
  it("preserves existing mention IDs rather than reducing mentions to text", () => {
    const markdown = "@[Reg](mention:11111111-1111-1111-1111-111111111111) Please review";
    expect(makeEditor(markdown).getMarkdown()).toBe(markdown);
  });
  it("preserves nested lists, code language and links", () => {
    const markdown = "1. First\n   - Child\n2. Second\n\n```ts\nconst x = 1;\n```\n\n[Review](https://example.com)";
    const editor = makeEditor(markdown);
    const roundTrip = makeEditor(editor.getMarkdown());
    expect(roundTrip.getJSON()).toEqual(editor.getJSON());
  });
  it("preserves ordinary newlines", () => {
    expect(makeEditor("First line\nSecond line").getMarkdown()).toBe("First line\nSecond line");
  });
  it.each(["| A | B |\n|---|---|\n| 1 | 2 |", "![Image](https://example.com/a.png)", "- [x] Done", "<div>Keep this</div>"])("keeps unsupported content in source mode: %s", (markdown) => {
    expect(needsMarkdownSource(markdown)).toBe(true);
  });
  it("does not treat Markdown-looking code as unsupported content", () => {
    expect(needsMarkdownSource("```html\n<div>literal</div>\n```\n\n**Supported**")).toBe(false);
  });
  it("strips unsafe link destinations without dropping their text", () => {
    const editor = makeEditor("[keep this](javascript:alert%281%29)");
    expect(editor.getMarkdown()).toBe("keep this");
    expect(safeEditorHref(" java\nscript:alert(1)")).toBe(false);
    expect(safeEditorHref("https://example.com")).toBe(true);
  });
  it("toolbar commands change the Markdown document", () => {
    const editor = makeEditor("Focus here");
    editor.commands.selectAll();
    formatRichText(editor, "bold");
    expect(editor.getMarkdown()).toBe("**Focus here**");
    formatRichText(editor, "bold");
    expect(editor.getMarkdown()).toBe("Focus here");
    formatRichText(editor, "highlight");
    expect(editor.getMarkdown()).toBe("==Focus here==");
  });
  it("undo and redo preserve formatted document edits", () => {
    const editor = makeEditor("Original");
    editor.commands.selectAll();
    formatRichText(editor, "italic");
    expect(editor.getMarkdown()).toBe("*Original*");
    editor.commands.undo();
    expect(editor.getMarkdown()).toBe("Original");
    editor.commands.redo();
    expect(editor.getMarkdown()).toBe("*Original*");
  });
  it.each(["**bold**", "*italic*", "~~removed~~", "==focus==", "`code`"])("converts typed inline Markdown after Shift+Enter: %s", (markdown) => {
    const editor = makeEditor("First line");
    handleRichEnter(editor, { key: "Enter", shiftKey: true, isComposing: false }, true);
    for (const char of markdown) {
      const { from, to } = editor.state.selection;
      const handled = editor.view.someProp("handleTextInput", (fn) => fn(editor.view, from, to, char, () => editor.state.tr.insertText(char, from, to)));
      if (!handled) editor.view.dispatch(editor.state.tr.insertText(char, from, to));
    }
    const last = editor.state.doc.firstChild?.lastChild;
    expect(last?.marks.length).toBe(1);
    expect(last?.textContent).toBe(markdown.replace(/^([*~=`]+)|([*~=`]+)$/g, ""));
  });
});

describe("Enter rules", () => {
  const enter = { key: "Enter", shiftKey: false, isComposing: false };
  const shiftEnter = { ...enter, shiftKey: true };
  it("Enter submits Discussion without modifying the draft", () => {
    const editor = makeEditor("Send this");
    const submit = vi.fn();
    expect(handleRichEnter(editor, enter, true, submit)).toBe(true);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(editor.getMarkdown()).toBe("Send this");
  });
  it("Shift+Enter adds a newline without submitting", () => {
    const editor = makeEditor("First");
    const submit = vi.fn();
    handleRichEnter(editor, shiftEnter, true, submit);
    editor.commands.insertContent("Second");
    expect(editor.getMarkdown()).toBe("First\nSecond");
    expect(submit).not.toHaveBeenCalled();
  });
  it("Shift+Enter advances a numbered list", () => {
    const editor = makeEditor("1. First");
    handleRichEnter(editor, shiftEnter, true);
    editor.commands.insertContent("Second");
    expect(editor.getMarkdown().trimEnd()).toBe("1. First\n2. Second");
  });
  it("Shift+Enter advances a bullet list", () => {
    const editor = makeEditor("- First");
    handleRichEnter(editor, shiftEnter, true);
    editor.commands.insertContent("Second");
    expect(editor.getMarkdown().trimEnd()).toBe("- First\n- Second");
  });
  it("Shift+Enter exits a blank list item", () => {
    const editor = makeEditor("- First");
    handleRichEnter(editor, shiftEnter, true);
    handleRichEnter(editor, shiftEnter, true);
    editor.commands.insertContent("Outside");
    expect(editor.getMarkdown().trimEnd()).toBe("- First\n\nOutside");
  });
  it("splits a list item at the caret and retains its remaining text", () => {
    const editor = makeEditor("1. FirstSecond");
    editor.commands.setTextSelection(8); // doc → list → item → paragraph → First|
    handleRichEnter(editor, shiftEnter, true);
    expect(editor.getMarkdown().trimEnd()).toBe("1. First\n2. Second");
  });
  it("keeps Shift+Enter inside fenced code", () => {
    const editor = makeEditor("```ts\nconst first = 1;\n```");
    editor.state.doc.descendants((node, pos) => { if (node.type.name === "codeBlock") editor.commands.setTextSelection(pos + node.nodeSize - 1); });
    handleRichEnter(editor, shiftEnter, true);
    editor.commands.insertContent("const second = 2;");
    expect(editor.getMarkdown()).toContain("const first = 1;\nconst second = 2;");
  });
  it("Acceptance Criteria Enter never submits", () => {
    const submit = vi.fn();
    expect(handleRichEnter(makeEditor("Criteria"), enter, false, submit)).toBe(false);
    expect(submit).not.toHaveBeenCalled();
  });
  it.each([true, false])("double Shift+Enter exits a quote in Discussion=%s", (discussion) => {
    const editor = makeEditor("> Quoted");
    handleRichEnter(editor, shiftEnter, discussion);
    handleRichEnter(editor, shiftEnter, discussion);
    editor.commands.insertContent("Outside");
    expect(editor.isActive("blockquote")).toBe(false);
    expect(editor.getMarkdown().trimEnd()).toBe("> Quoted\n\nOutside");
  });
  it.each([true, false])("double Shift+Enter exits a code block in Discussion=%s", (discussion) => {
    const editor = makeEditor("```ts\nconst first = 1;\n```");
    handleRichEnter(editor, shiftEnter, discussion);
    handleRichEnter(editor, shiftEnter, discussion);
    editor.commands.insertContent("Outside");
    expect(editor.isActive("codeBlock")).toBe(false);
    expect(editor.getMarkdown().trimEnd()).toBe("```ts\nconst first = 1;\n```\n\nOutside");
  });
  it("double Shift+Enter clears inline formatting without submitting", () => {
    const editor = makeEditor("**Bold**");
    const submit = vi.fn();
    handleRichEnter(editor, shiftEnter, true, submit);
    handleRichEnter(editor, shiftEnter, true, submit);
    editor.commands.insertContent("Plain");
    expect(editor.isActive("bold")).toBe(false);
    expect(editor.getMarkdown()).toContain("**Bold**\nPlain");
    expect(submit).not.toHaveBeenCalled();
  });
  it("does not submit during input-method composition", () => {
    const submit = vi.fn();
    expect(handleRichEnter(makeEditor("Draft"), { ...enter, isComposing: true }, true, submit)).toBe(false);
    expect(submit).not.toHaveBeenCalled();
  });
});