import type { ComponentType } from "react";
import {
  Bold,
  Code,
  Code2,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Strikethrough,
  TextQuote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MarkdownFormat } from "./markdownFormatting";

const controls: Array<{
  format: MarkdownFormat;
  label: string;
  shortcut?: string;
  icon: ComponentType<{ className?: string }>;
  group: number;
}> = [
  { format: "bold", label: "Bold", shortcut: "Ctrl+B", icon: Bold, group: 0 },
  { format: "italic", label: "Italic", shortcut: "Ctrl+I", icon: Italic, group: 0 },
  { format: "strikethrough", label: "Strikethrough", shortcut: "Ctrl+Shift+X", icon: Strikethrough, group: 0 },
  { format: "highlight", label: "Highlight", shortcut: "Ctrl+Shift+H", icon: Highlighter, group: 0 },
  { format: "link", label: "Insert link", shortcut: "Ctrl+K", icon: Link2, group: 1 },
  { format: "orderedList", label: "Numbered list", shortcut: "Ctrl+Shift+7", icon: ListOrdered, group: 2 },
  { format: "bulletList", label: "Bulleted list", shortcut: "Ctrl+Shift+8", icon: List, group: 2 },
  { format: "quote", label: "Quote", shortcut: "Ctrl+Shift+9", icon: TextQuote, group: 2 },
  { format: "inlineCode", label: "Inline code", shortcut: "Ctrl+E", icon: Code, group: 3 },
  { format: "codeBlock", label: "Code block", shortcut: "Ctrl+Shift+E", icon: Code2, group: 3 },
];

export function MarkdownToolbar({
  onFormat,
  disabled = false,
  className,
  activeFormats = [],
}: {
  onFormat: (format: MarkdownFormat) => void;
  disabled?: boolean;
  className?: string;
  activeFormats?: MarkdownFormat[];
}) {
  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      className={cn("flex items-center gap-0.5 overflow-x-auto", className)}
    >
      {controls.map(({ format, label, shortcut, icon: Icon, group }, index) => (
        <div key={format} className="flex shrink-0 items-center">
          {index > 0 && controls[index - 1].group !== group && (
            <span aria-hidden="true" className="mx-1 h-4 w-px bg-border/70" />
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn("h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground", activeFormats.includes(format) && "bg-primary/15 text-primary")}
            aria-label={label}
            aria-pressed={activeFormats.includes(format)}
            title={shortcut ? `${label} (${shortcut})` : label}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onFormat(format)}
          >
            <Icon className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
}
