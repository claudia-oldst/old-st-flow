import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { rehypeMarkdownHighlight } from "@/features/_shared/markdown/rehypeMarkdownHighlight";

export function MarkdownView({ source }: { source: string }) {
  return (
    <div className="markdown-content text-sm leading-relaxed text-foreground/90 [&_h1]:mt-3 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:mt-3 [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_input[type=checkbox]]:mr-1.5">
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} rehypePlugins={[rehypeMarkdownHighlight]}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
