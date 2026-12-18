import type { ReactNode } from "react";

function safeHref(href: string): string | null {
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (href.startsWith("https://") || href.startsWith("http://") || href.startsWith("mailto:")) return href;
  return null;
}

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b-${index}`}>{token.slice(2, -2)}</strong>);
    } else {
      const linked = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const href = linked ? safeHref(linked[2]) : null;
      if (linked && href) {
        const external = href.startsWith("http");
        nodes.push(
          <a key={`${keyPrefix}-a-${index}`} href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
            {linked[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    last = match.index + token.length;
    index += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let key = 0;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(" ");
    blocks.push(<p key={`p-${key++}`}>{inline(text, `p${key}`)}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (list.length === 0) return;
    blocks.push(
      <ul key={`u-${key++}`}>
        {list.map((item, itemIndex) => (
          <li key={itemIndex}>{inline(item, `l${key}-${itemIndex}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "") {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      const content = inline(heading[2], `h${key}`);
      if (level === 1) blocks.push(<h2 key={`h-${key++}`}>{content}</h2>);
      else if (level === 2) blocks.push(<h3 key={`h-${key++}`}>{content}</h3>);
      else blocks.push(<h4 key={`h-${key++}`}>{content}</h4>);
      continue;
    }
    if (trimmed.startsWith("- ")) {
      flushParagraph();
      list.push(trimmed.slice(2));
      continue;
    }
    flushList();
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  return <div className="prose-crew">{blocks}</div>;
}
