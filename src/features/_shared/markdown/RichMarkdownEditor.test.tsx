import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { RichMarkdownEditor } from "./RichMarkdownEditor";
import { editorFromTextbox, installEditorTestGeometry } from "./editorTestUtils";

beforeAll(installEditorTestGeometry);
afterEach(cleanup);
const reg = { id: "11111111-1111-1111-1111-111111111111", name: "Reg" };

function Draft({ initial = "", onSubmit = vi.fn(), disabled = false, discussion = true, mentions = false }) {
  const [value, setValue] = useState(initial);
  return <RichMarkdownEditor value={value} onChange={setValue} onSubmit={() => onSubmit(value)} disabled={disabled}
    discussion={discussion} mentionCandidates={mentions ? [reg] : []} />;
}

describe("shared editor integration", () => {
  it("Enter picks a suggested mention first, then sends its stored ID", () => {
    const onSubmit = vi.fn();
    render(<Draft onSubmit={onSubmit} mentions />);
    const box = screen.getByRole("textbox");
    act(() => { editorFromTextbox(box).commands.insertContent("@Re"); });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(editorFromTextbox(box).getMarkdown()).toBe(`@[Reg](mention:${reg.id}) `);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith(`@[Reg](mention:${reg.id}) `);
  });
  it("Escape dismisses mention selection so Enter can submit plain text", () => {
    const onSubmit = vi.fn();
    render(<Draft onSubmit={onSubmit} mentions />);
    const box = screen.getByRole("textbox");
    act(() => { editorFromTextbox(box).commands.insertContent("@Re"); });
    fireEvent.keyDown(box, { key: "Escape" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith("@Re");
  });
  it("Shift+Enter list changes are serialized into the submission", () => {
    const onSubmit = vi.fn();
    render(<Draft initial="1. First" onSubmit={onSubmit} />);
    const box = screen.getByRole("textbox");
    const editor = editorFromTextbox(box);
    act(() => { editor.commands.setTextSelection(editor.state.doc.content.size - 1); });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    act(() => { editor.commands.insertContent("Second"); });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(String(onSubmit.mock.calls[0][0]).trimEnd()).toBe("1. First\n2. Second");
  });
  it("keeps unsupported Markdown unchanged when submitting from source mode", () => {
    const onSubmit = vi.fn();
    const original = "| A | B |\n|---|---|\n| 1 | 2 |";
    render(<Draft initial={original} onSubmit={onSubmit} />);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith(original);
  });
  it("keeps Acceptance Criteria Enter as editing, not submission", () => {
    const onSubmit = vi.fn();
    render(<Draft initial="Criteria" onSubmit={onSubmit} discussion={false} />);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("loads changed external drafts without replacing ordinary keystroke selections", () => {
    const onChange = vi.fn();
    const { rerender } = render(<RichMarkdownEditor value="Original" onChange={onChange} />);
    rerender(<RichMarkdownEditor value="**Replacement**" onChange={onChange} />);
    expect(editorFromTextbox(screen.getByRole("textbox")).getMarkdown()).toBe("**Replacement**");
    expect(onChange).not.toHaveBeenCalled();
  });
  it("intercepts clipboard files without inserting their text", () => {
    const onPasteFiles = vi.fn(() => true);
    render(<RichMarkdownEditor value="" onChange={vi.fn()} onPasteFiles={onPasteFiles} />);
    fireEvent.paste(screen.getByRole("textbox"), { clipboardData: { getData: () => "image.png", items: [] } });
    expect(onPasteFiles).toHaveBeenCalledTimes(1);
    expect(editorFromTextbox(screen.getByRole("textbox")).getMarkdown()).toBe("");
  });
  it("pasted Markdown remains editable formatted content", () => {
    render(<Draft />);
    const box = screen.getByRole("textbox");
    fireEvent.paste(box, { clipboardData: { getData: () => "**Review**\n\n- First\n- Second", items: [] } });
    expect(editorFromTextbox(box).getMarkdown().trimEnd()).toBe("**Review**\n\n- First\n- Second");
  });
  it("changing disabled state does not emit or overwrite saved content", () => {
    const onChange = vi.fn();
    const { rerender } = render(<RichMarkdownEditor value="Original" onChange={onChange} />);
    rerender(<RichMarkdownEditor value="Original" onChange={onChange} disabled />);
    expect(editorFromTextbox(screen.getByRole("textbox")).isEditable).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});