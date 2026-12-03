import { Extension, markInputRule, Node, type Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import HardBreak from "@tiptap/extension-hard-break";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import { marked } from "marked";
import type { MarkdownFormat } from "./markdownFormatting";

export interface EditorMention { id: string; name: string }

export function safeEditorHref(href: string): boolean {
  const normalized = href.replace(/[\u0000-\u0020\u007f]/g, "");
  return !/^[a-z][a-z\d+.-]*:/i.test(normalized) || /^(https?:|mailto:|tel:)/i.test(normalized);
}

// Tables, images, task lists and raw HTML stay in the source editor. Never
// feed unsupported tokens to a parser that could silently discard them.
export function needsMarkdownSource(value: string): boolean {
  let unsupported = false;
  marked.walkTokens(marked.lexer(value), (token) => {
    if (token.type === "table" || token.type === "image" || token.type === "html" ||
      (token.type === "list_item" && token.task)) unsupported = true;
  });
  return unsupported;
}

const TicketMention = Node.create({
  name: "ticketMention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,
  addAttributes: () => ({ id: { default: "" }, name: { default: "" } }),
  parseHTML: () => [{ tag: "span[data-ticket-mention]" }],
  renderHTML: ({ node }) => ["span", {
    "data-ticket-mention": node.attrs.id,
    class: "markdown-mention",
  }, `@${node.attrs.name}`],
  renderText: ({ node }) => `@${node.attrs.name}`,
  renderMarkdown: (node) => `@[${String(node.attrs?.name ?? "").replace(/[\\[\]]/g, "\\$&")}](mention:${node.attrs?.id})`,
  markdownTokenizer: {
    name: "ticketMention",
    level: "inline",
    start: (src) => src.indexOf("@["),
    tokenize: (src) => {
      const match = /^@\[((?:\\.|[^\]])+)\]\(mention:([0-9a-f-]{36})\)/i.exec(src);
      if (!match) return undefined;
      return { type: "ticketMention", raw: match[0], name: match[1].replace(/\\(.)/g, "$1"), id: match[2] };
    },
  },
  parseMarkdown: (token, helpers) => helpers.createNode("ticketMention", { id: token.id, name: token.name }),
});

const SafeLink = Link.extend({
  parseMarkdown: (token, helpers) => {
    const content = helpers.parseInline(token.tokens || []);
    const href = typeof token.href === "string" ? token.href : "";
    return safeEditorHref(href) ? helpers.applyMark("link", content, { href, title: token.title || null }) : content;
  },
});

// Do not consume preceding whitespace: a hard break has document length one
// but textBetween omits it, so upstream whitespace-consuming rules reject it.
const InlineMarkdownRules = Extension.create({
  name: "inlineMarkdownRules",
  addInputRules() {
    const rules: Array<[string, RegExp]> = [
      ["bold", /(?<!\S)(\*\*([^*]+)\*\*)$/],
      ["italic", /(?<!\S)(\*([^*]+)\*)$/],
      ["strike", /(?<!\S)(~~([^~]+)~~)$/],
      ["highlight", /(?<!\S)(==([^=]+)==)$/],
      ["code", /(?<!\S)(`([^`]+)`)$/],
    ];
    return rules.flatMap(([name, find]) => {
      const type = this.editor.schema.marks[name];
      return type ? [markInputRule({ find, type })] : [];
    });
  },
});

export function richTextExtensions(placeholder = "") {
  return [
    StarterKit.configure({ underline: false, hardBreak: false, link: false }),
    // The app stores ordinary Shift+Enter newlines as Markdown newlines.
    HardBreak.extend({ renderMarkdown: () => "\n", renderText: () => "\n" }),
    SafeLink.configure({ openOnClick: false, autolink: true }),
    Highlight,
    InlineMarkdownRules,
    TicketMention,
    Placeholder.configure({ placeholder }),
    Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  ];
}

export function formatRichText(editor: Editor, format: MarkdownFormat, linkHref?: string): boolean {
  const chain = editor.chain().focus();
  switch (format) {
    case "bold": return chain.toggleBold().run();
    case "italic": return chain.toggleItalic().run();
    case "strikethrough": return chain.toggleStrike().run();
    case "highlight": return chain.toggleHighlight().run();
    case "orderedList": return chain.toggleOrderedList().run();
    case "bulletList": return chain.toggleBulletList().run();
    case "quote": return chain.toggleBlockquote().run();
    case "inlineCode": return chain.toggleCode().run();
    case "codeBlock": return chain.toggleCodeBlock().run();
    case "link": {
      if (linkHref === "") return chain.extendMarkRange("link").unsetLink().run();
      if (!linkHref || !safeEditorHref(linkHref)) return false;
      return chain.extendMarkRange("link").setLink({ href: linkHref }).run();
    }
  }
}

export function richTextActiveFormats(editor: Editor): MarkdownFormat[] {
  const mapping: Array<[MarkdownFormat, string]> = [
    ["bold", "bold"], ["italic", "italic"], ["strikethrough", "strike"],
    ["highlight", "highlight"], ["link", "link"], ["orderedList", "orderedList"],
    ["bulletList", "bulletList"], ["quote", "blockquote"], ["inlineCode", "code"], ["codeBlock", "codeBlock"],
  ];
  return mapping.filter(([, name]) => editor.isActive(name)).map(([format]) => format);
}

/** Discussion Enter submits; both editor modes continue lists on Shift+Enter. */
export function handleRichEnter(
  editor: Editor,
  event: Pick<KeyboardEvent, "key" | "shiftKey" | "isComposing">,
  discussion: boolean,
  onSubmit?: () => void,
): boolean {
  if (event.key !== "Enter" || event.isComposing || editor.view.composing) return false;
  if (discussion && !event.shiftKey) {
    onSubmit?.();
    return true;
  }
  if (!event.shiftKey) return false; // Acceptance Criteria keeps normal Enter.
  const { $from, empty } = editor.state.selection;
  const atEnd = empty && $from.parentOffset === $from.parent.content.size;
  const previousBreak = atEnd && $from.nodeBefore?.type.name === "hardBreak";
  if (editor.isActive("codeBlock")) {
    if (atEnd && $from.parent.textContent.endsWith("\n")) {
      return editor.chain().deleteRange({ from: $from.pos - 1, to: $from.pos }).exitCode().command(({ tr }) => { tr.setStoredMarks([]); return true; }).run();
    }
    return editor.commands.newlineInCode();
  }
  if (editor.isActive("listItem")) {
    if (editor.commands.splitListItem("listItem")) return true;
    return editor.chain().liftListItem("listItem").command(({ tr }) => { tr.setStoredMarks([]); return true; }).run();
  }
  if (previousBreak) {
    const chain = editor.chain().deleteRange({ from: $from.pos - 1, to: $from.pos });
    if (editor.isActive("blockquote")) return chain.splitBlock().lift("blockquote").command(({ tr }) => { tr.setStoredMarks([]); return true; }).run();
    return chain.setHardBreak().command(({ tr }) => { tr.setStoredMarks([]); return true; }).run();
  }
  if (atEnd && !$from.parent.content.size && editor.isActive("blockquote")) {
    return editor.chain().lift("blockquote").command(({ tr }) => { tr.setStoredMarks([]); return true; }).run();
  }
  return editor.commands.setHardBreak();
}

export function mentionAtCaret(editor: Editor): { from: number; to: number; query: string } | null {
  const { $from, empty } = editor.state.selection;
  if (!empty || editor.isActive("codeBlock") || editor.isActive("code")) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, "\n", "\ufffc");
  const match = /(?:^|[\s(])@([^\n@\]()]{0,30})$/.exec(before);
  if (!match) return null;
  return { from: $from.pos - match[1].length - 1, to: $from.pos, query: match[1] };
}