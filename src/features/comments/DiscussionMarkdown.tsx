import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { rehypeMarkdownHighlight } from "@/features/_shared/markdown/rehypeMarkdownHighlight";
import { markdownComponents } from "./commentMarkdown";

export function CommentMarkdown({ source }: { source: string }) {
  return (
    <div className="markdown-content">
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkBreaks]}
      rehypePlugins={[rehypeMarkdownHighlight]}
      components={markdownComponents}
    >
      {source}
    </ReactMarkdown>
    </div>
  );
}
