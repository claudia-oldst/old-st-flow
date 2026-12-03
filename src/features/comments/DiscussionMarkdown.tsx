import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { rehypeMarkdownHighlight } from "@/features/_shared/markdown/rehypeMarkdownHighlight";
import { markdownComponents } from "./commentMarkdown";

export function CommentMarkdown({ source }: { source: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeMarkdownHighlight]}
      components={markdownComponents}
    >
      {source}
    </ReactMarkdown>
  );
}
