import { useCallback, type KeyboardEvent, type RefObject } from "react";
import {
  continueMarkdownList,
  formatMarkdown,
  markdownFormatForShortcut,
  type MarkdownChange,
  type MarkdownFormat,
} from "./markdownFormatting";

export function useMarkdownEditor(
  textareaRef: RefObject<HTMLTextAreaElement>,
  value: string,
  onChange: (change: MarkdownChange) => void,
) {
  const applyChange = useCallback(
    (change: MarkdownChange) => {
      onChange(change);
      requestAnimationFrame(() => {
        const textarea = textareaRef.current;
        textarea?.focus();
        textarea?.setSelectionRange(change.selectionStart, change.selectionEnd);
      });
    },
    [onChange, textareaRef],
  );

  const applyFormat = useCallback(
    (format: MarkdownFormat) => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      applyChange(formatMarkdown(value, textarea.selectionStart, textarea.selectionEnd, format));
    },
    [applyChange, textareaRef, value],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
      const format = markdownFormatForShortcut(event);
      if (format) {
        event.preventDefault();
        applyFormat(format);
        return true;
      }
      if (event.key === "Enter" && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
        const textarea = event.currentTarget;
        const change = continueMarkdownList(textarea.value, textarea.selectionStart, textarea.selectionEnd);
        if (change) {
          event.preventDefault();
          applyChange(change);
          return true;
        }
      }
      return false;
    },
    [applyChange, applyFormat],
  );

  return { applyFormat, handleKeyDown };
}
