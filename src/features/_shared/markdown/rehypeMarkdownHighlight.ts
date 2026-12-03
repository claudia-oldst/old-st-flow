interface HastNode {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

function highlightedTextNodes(value: string): HastNode[] {
  const nodes: HastNode[] = [];
  const pattern = /==([^=\n]+?)==/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(value))) {
    if (match.index > cursor) nodes.push({ type: "text", value: value.slice(cursor, match.index) });
    nodes.push({
      type: "element",
      tagName: "mark",
      properties: {},
      children: [{ type: "text", value: match[1] }],
    });
    cursor = match.index + match[0].length;
  }
  if (cursor < value.length) nodes.push({ type: "text", value: value.slice(cursor) });
  return nodes.length > 0 ? nodes : [{ type: "text", value }];
}

function visit(node: HastNode) {
  if (node.tagName === "code" || node.tagName === "pre" || !node.children) return;
  const children: HastNode[] = [];
  for (const child of node.children) {
    if (child.type === "text" && child.value?.includes("==")) {
      children.push(...highlightedTextNodes(child.value));
    } else {
      visit(child);
      children.push(child);
    }
  }
  node.children = children;
}

/** Render ==highlighted== text without enabling raw HTML in Markdown. */
export function rehypeMarkdownHighlight() {
  return (tree: HastNode) => visit(tree);
}
