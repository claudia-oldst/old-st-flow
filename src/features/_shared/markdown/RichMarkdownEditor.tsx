import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { Code2, Pencil, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { MarkdownToolbar } from "./MarkdownToolbar";
import { useMarkdownEditor } from "./useMarkdownEditor";
import { continueMarkdownList, markdownFormatForShortcut } from "./markdownFormatting";
import {
  formatRichText, handleRichEnter, mentionAtCaret, needsMarkdownSource,
  richTextActiveFormats, richTextExtensions, safeEditorHref, type EditorMention,
} from "./richTextExtensions";

export interface MentionMenuProps {
  items: EditorMention[];
  activeIndex: number;
  onPick: (person: EditorMention) => void;
}

interface Props {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  compact?: boolean;
  discussion?: boolean;
  onSubmit?: () => void;
  mentionCandidates?: EditorMention[];
  renderMentions?: (props: MentionMenuProps) => ReactNode;
  onPasteFiles?: (clipboard: DataTransfer) => boolean;
}

export function RichMarkdownEditor(props: Props) {
  const { value, onChange, placeholder = "Write a comment…", disabled = false, autoFocus = false,
    compact = false, discussion = false } = props;
  const latest = useRef(props);
  latest.current = props;
  const lastEmitted = useRef(value);
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const [sourceMode, setSourceMode] = useState(() => needsMarkdownSource(value));
  const [activeFormats, setActiveFormats] = useState<ReturnType<typeof richTextActiveFormats>>([]);
  const [mentionMenu, setMentionMenu] = useState<MentionMenuProps | null>(null);
  const activeMention = useRef(0);
  const dismissedMention = useRef<string | null>(null);
  const [linkHref, setLinkHref] = useState<string | null>(null);

  const pickMention = (editor: Editor, person: EditorMention) => {
    const range = mentionAtCaret(editor);
    if (!range) return;
    editor.chain().focus().insertContentAt({ from: range.from, to: range.to }, [
      { type: "ticketMention", attrs: { id: person.id, name: person.name } },
      { type: "text", text: " " },
    ]).run();
    setMentionMenu(null);
  };
  const suggestions = (editor: Editor) => {
    const range = mentionAtCaret(editor);
    if (!range) return [];
    if (dismissedMention.current === `${range.from}:${range.query}`) return [];
    return (latest.current.mentionCandidates ?? [])
      .filter((person) => person.name.toLowerCase().includes(range.query.trim().toLowerCase())).slice(0, 8);
  };
  const sync = (editor: Editor) => {
    setActiveFormats(richTextActiveFormats(editor));
    const items = suggestions(editor);
    activeMention.current = Math.min(activeMention.current, Math.max(0, items.length - 1));
    setMentionMenu(items.length ? { items, activeIndex: activeMention.current,
      onPick: (person) => pickMention(editor, person) } : null);
  };

  const editor = useEditor({
    extensions: richTextExtensions(placeholder),
    content: sourceMode ? "" : value,
    contentType: "markdown",
    editable: !disabled,
    autofocus: autoFocus && !sourceMode ? "end" : false,
    onUpdate: ({ editor: current }) => {
      lastEmitted.current = current.getMarkdown();
      latest.current.onChange(lastEmitted.current);
      activeMention.current = 0;
      sync(current);
    },
    onSelectionUpdate: ({ editor: current }) => sync(current),
    onTransaction: ({ editor: current }) => sync(current),
    onBlur: () => setMentionMenu(null),
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": placeholder, "data-placeholder": placeholder },
      handleKeyDown: (view, event) => {
        const current = viewToEditor.current;
        if (!current || event.isComposing || view.composing) return false;
        const items = suggestions(current);
        if (items.length) {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            activeMention.current = (activeMention.current + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
            sync(current);
            return true;
          }
          if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
            const person = items[activeMention.current];
            if (person) pickMention(current, person);
            return true;
          }
          if (event.key === "Escape") {
            const range = mentionAtCaret(current);
            dismissedMention.current = range ? `${range.from}:${range.query}` : null;
            setMentionMenu(null);
            return true;
          }
        }
        const format = markdownFormatForShortcut(event);
        if (format === "link") { setLinkHref(current.getAttributes("link").href ?? "https://"); return true; }
        if (format) return formatRichText(current, format);
        return handleRichEnter(current, event, !!latest.current.discussion, latest.current.onSubmit);
      },
      handlePaste: (view, event) => {
        if (event.clipboardData && latest.current.onPasteFiles?.(event.clipboardData)) return true;
        const current = viewToEditor.current;
        const text = event.clipboardData?.getData("text/plain");
        if (!current || !text) return false;
        if (needsMarkdownSource(text)) {
          // Preserve unsupported pasted text literally, without importing HTML.
          view.dispatch(view.state.tr.insertText(text));
        } else {
          current.commands.insertContent(text, { contentType: "markdown" });
        }
        return true;
      },
    },
  });
  const viewToEditor = useRef(editor);
  viewToEditor.current = editor;

  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  useEffect(() => {
    if (!editor || value === lastEmitted.current) return;
    lastEmitted.current = value;
    if (needsMarkdownSource(value)) { setSourceMode(true); return; }
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
  }, [editor, value]);

  const sourceMarkdown = useMarkdownEditor(sourceRef, value, (change) => onChange(change.value));
  const switchMode = () => {
    if (!editor) return;
    if (sourceMode) {
      if (needsMarkdownSource(value)) return;
      editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
      setSourceMode(false);
      editor.commands.focus("end");
    } else { setSourceMode(true); setMentionMenu(null); }
  };

  return (
    <div className="relative min-w-0">
      {!sourceMode && mentionMenu && props.renderMentions?.(mentionMenu)}
      <div className="flex min-w-0 items-center border-b border-border/60 px-1 pb-1">
        <MarkdownToolbar
          className="min-w-0 flex-1"
          disabled={disabled}
          activeFormats={sourceMode ? [] : activeFormats}
          onFormat={(format) => {
            if (sourceMode) { sourceMarkdown.applyFormat(format); return; }
            if (!editor) return;
            if (format === "link") setLinkHref(editor.getAttributes("link").href ?? "https://");
            else formatRichText(editor, format);
          }}
        />
        <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0"
          disabled={disabled || (sourceMode && needsMarkdownSource(value))}
          title={sourceMode ? "Formatted text" : "Markdown source"}
          aria-label={sourceMode ? "Formatted text" : "Markdown source"} onClick={switchMode}>
          {sourceMode ? <Pencil className="h-3.5 w-3.5" /> : <Code2 className="h-3.5 w-3.5" />}
        </Button>
      </div>
      {linkHref !== null && (
        <form className="flex items-center gap-1 border-b border-border px-1 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (editor && safeEditorHref(linkHref)) { formatRichText(editor, "link", linkHref); setLinkHref(null); }
          }}>
          <Input aria-label="Link URL" value={linkHref} onChange={(event) => setLinkHref(event.target.value)} autoFocus className="h-8 min-w-0" />
          <Button type="submit" variant="ghost" size="icon" aria-label="Apply link" title="Apply link" disabled={!safeEditorHref(linkHref)}><Check className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Cancel link" title="Cancel link" onClick={() => { setLinkHref(null); editor?.commands.focus(); }}><X className="h-4 w-4" /></Button>
        </form>
      )}
      {sourceMode ? (
        <Textarea ref={sourceRef} value={value} onChange={(event) => { lastEmitted.current = event.target.value; onChange(event.target.value); }}
          placeholder={placeholder} aria-label={placeholder} disabled={disabled} autoFocus={autoFocus}
          className={cn("resize-y border-0 bg-transparent font-mono text-sm focus-visible:ring-0", discussion ? (compact ? "min-h-24" : "min-h-[120px]") : "min-h-[320px]")}
          onPaste={(event) => { if (props.onPasteFiles?.(event.clipboardData)) event.preventDefault(); }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (discussion && event.key === "Enter" && !event.shiftKey) { event.preventDefault(); props.onSubmit?.(); return; }
            if (event.key === "Enter" && event.shiftKey) {
              const el = event.currentTarget;
              const change = continueMarkdownList(value, el.selectionStart, el.selectionEnd);
              if (change) { event.preventDefault(); onChange(change.value); requestAnimationFrame(() => el.setSelectionRange(change.selectionStart, change.selectionEnd)); return; }
            }
            sourceMarkdown.handleKeyDown(event);
          }} />
      ) : (
        <EditorContent editor={editor} className={cn("rich-markdown-editor px-1 py-2 text-sm leading-5", disabled && "opacity-60",
          discussion ? (compact ? "rich-markdown-compact" : "rich-markdown-discussion") : "rich-markdown-criteria")} />
      )}
    </div>
  );
}