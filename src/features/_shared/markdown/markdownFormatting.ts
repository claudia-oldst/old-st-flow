export type MarkdownFormat =
  | "bold"
  | "italic"
  | "strikethrough"
  | "highlight"
  | "link"
  | "orderedList"
  | "bulletList"
  | "quote"
  | "inlineCode"
  | "codeBlock";

export interface MarkdownChange {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

interface ShortcutLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const INLINE_FORMATS = {
  bold: { marker: "**", placeholder: "bold text" },
  italic: { marker: "*", placeholder: "italic text" },
  strikethrough: { marker: "~~", placeholder: "strikethrough text" },
  highlight: { marker: "==", placeholder: "highlighted text" },
  inlineCode: { marker: "`", placeholder: "code" },
} as const;

function inlineChange(
  value: string,
  start: number,
  end: number,
  marker: string,
  placeholder: string,
): MarkdownChange {
  const selected = value.slice(start, end) || placeholder;
  const replacement = `${marker}${selected}${marker}`;
  const selectionStart = start + marker.length;
  return {
    value: value.slice(0, start) + replacement + value.slice(end),
    selectionStart,
    selectionEnd: selectionStart + selected.length,
  };
}

function linkChange(value: string, start: number, end: number): MarkdownChange {
  const selected = value.slice(start, end);
  const label = selected || "link text";
  const url = "https://";
  const replacement = `[${label}](${url})`;
  const highlightStart = start + (selected ? label.length + 3 : 1);
  const highlightLength = selected ? url.length : label.length;
  return {
    value: value.slice(0, start) + replacement + value.slice(end),
    selectionStart: highlightStart,
    selectionEnd: highlightStart + highlightLength,
  };
}

function lineChange(
  value: string,
  start: number,
  end: number,
  format: "orderedList" | "bulletList" | "quote",
): MarkdownChange {
  const effectiveEnd = end > start && value[end - 1] === "\n" ? end - 1 : end;
  const lineStart = start === 0 ? 0 : value.lastIndexOf("\n", start - 1) + 1;
  const nextNewline = value.indexOf("\n", effectiveEnd);
  const lineEnd = nextNewline === -1 ? value.length : nextNewline;
  const original = value.slice(lineStart, lineEnd);
  const isEmpty = original.length === 0;
  const source = isEmpty
    ? format === "quote"
      ? "Quote"
      : "List item"
    : original;
  const lines = source.split("\n");

  const pattern = format === "orderedList" ? /^\s*\d+[.)]\s+/ : format === "bulletList" ? /^\s*[-*+]\s+/ : /^\s*>\s?/;
  const populated = lines.filter((line) => line.trim().length > 0);
  const remove = populated.length > 0 && populated.every((line) => pattern.test(line));
  const replacement = lines
    .map((line, index) => {
      if (remove) return line.replace(pattern, "");
      if (format === "orderedList") return `${index + 1}. ${line}`;
      if (format === "bulletList") return `- ${line}`;
      return `> ${line}`;
    })
    .join("\n");

  const placeholderOffset = format === "orderedList" ? 3 : 2;
  return {
    value: value.slice(0, lineStart) + replacement + value.slice(lineEnd),
    selectionStart: isEmpty ? lineStart + placeholderOffset : lineStart,
    selectionEnd: isEmpty ? lineStart + placeholderOffset + source.length : lineStart + replacement.length,
  };
}

export function formatMarkdown(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  format: MarkdownFormat,
): MarkdownChange {
  const start = Math.max(0, Math.min(selectionStart, selectionEnd));
  const end = Math.min(value.length, Math.max(selectionStart, selectionEnd));

  if (format === "orderedList" || format === "bulletList" || format === "quote") {
    return lineChange(value, start, end, format);
  }
  if (format === "link") return linkChange(value, start, end);
  if (format === "codeBlock") {
    const selected = value.slice(start, end) || "code";
    const leadingNewline = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
    const trailingNewline = end < value.length && value[end] !== "\n" ? "\n" : "";
    const replacement = `${leadingNewline}\`\`\`\n${selected}\n\`\`\`${trailingNewline}`;
    const contentStart = start + leadingNewline.length + 4;
    return {
      value: value.slice(0, start) + replacement + value.slice(end),
      selectionStart: contentStart,
      selectionEnd: contentStart + selected.length,
    };
  }

  const config = INLINE_FORMATS[format];
  return inlineChange(value, start, end, config.marker, config.placeholder);
}

/** Continue a Markdown list on Enter, or remove its marker when the item is empty. */
export function continueMarkdownList(value: string, start: number, end: number): MarkdownChange | null {
  if (start !== end) return null;
  const lineStart = start === 0 ? 0 : value.lastIndexOf("\n", start - 1) + 1;
  const nextNewline = value.indexOf("\n", start);
  const lineEnd = nextNewline === -1 ? value.length : nextNewline;
  const line = value.slice(lineStart, lineEnd);
  const match = line.match(/^(\s*)([-+*]|\d+[.)])(\s+)(.*)$/);
  if (!match) return null;

  const [, indent, marker, spacing, content] = match;
  if (!content.trim()) {
    return {
      value: value.slice(0, lineStart) + indent + value.slice(lineEnd),
      selectionStart: lineStart + indent.length,
      selectionEnd: lineStart + indent.length,
    };
  }

  const numbered = marker.match(/^(\d+)([.)])$/);
  const nextMarker = numbered ? `${Number(numbered[1]) + 1}${numbered[2]}` : marker;
  const insertion = `\n${indent}${nextMarker}${spacing}`;
  const caret = start + insertion.length;
  return {
    value: value.slice(0, start) + insertion + value.slice(start),
    selectionStart: caret,
    selectionEnd: caret,
  };
}

export function markdownFormatForShortcut(event: ShortcutLike): MarkdownFormat | null {
  if ((!event.metaKey && !event.ctrlKey) || event.altKey) return null;
  const key = event.key.toLowerCase();
  if (event.shiftKey) {
    if (key === "x") return "strikethrough";
    if (key === "h") return "highlight";
    if (key === "7" || key === "&") return "orderedList";
    if (key === "8" || key === "*") return "bulletList";
    if (key === "9" || key === "(") return "quote";
    if (key === "e") return "codeBlock";
    return null;
  }
  if (key === "b") return "bold";
  if (key === "i") return "italic";
  if (key === "k") return "link";
  if (key === "e") return "inlineCode";
  return null;
}
