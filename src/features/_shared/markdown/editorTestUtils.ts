import type { Editor } from "@tiptap/core";

/** jsdom has no layout; ProseMirror still requests caret geometry. */
export function installEditorTestGeometry() {
  const rect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", { configurable: true, value: rect });
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] });
  Object.defineProperty(HTMLElement.prototype, "getClientRects", { configurable: true, value: () => [] });
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => null });
}

export function editorFromTextbox(element: HTMLElement): Editor {
  const editor = (element as HTMLElement & { editor?: Editor }).editor;
  if (!editor) throw new Error("Rich text editor has not mounted");
  return editor;
}