"use client";

import { createContext, useContext, type ReactNode } from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { useMessages } from "../../i18n/useMessages.js";
import { cn } from "../../lib/cn.js";
import { IMAGE_PROTOCOL_PATTERN, safeUrl } from "../../lib/safe-url.js";
import { CodeView } from "./CodeView.js";
import { Heading, type HeadingProps } from "./Heading.js";
import { Link } from "./Link.js";

export interface MarkdownViewProps {
  /** Untrusted Markdown text. Raw HTML is not rendered. */
  content: string;
  /** Indicates a growing answer; incomplete syntax stays literal in either mode. */
  streaming?: boolean;
  /** Shifts heading levels down to fit a containing document, at most to h6. Defaults to 0. */
  headingOffset?: 0 | 1 | 2;
  /** Defaults to localized text. Enable lazy loading for Markdown images with allowed URLs. */
  images?: "text" | "render";
  className?: string;
  /** Trusted display nodes inside CodeView; copying always uses the plain code string. */
  renderCode?: (code: string, language: string | undefined) => ReactNode;
}

function transformUrl(value: string, key: string): string {
  return safeUrl(value, true, key === "src" ? IMAGE_PROTOCOL_PATTERN : undefined);
}

const MarkdownRenderContext = createContext<
  Pick<MarkdownViewProps, "headingOffset" | "images" | "renderCode">
>({});

function MarkdownCode({ node }: ExtraProps) {
  const { renderCode } = useContext(MarkdownRenderContext);
  const codeNode = node?.children.find(
    (child) => child.type === "element" && child.tagName === "code"
  );
  if (codeNode?.type !== "element") return null;
  const text = codeNode.children
    .map((child) => (child.type === "text" ? child.value : ""))
    .join("");
  // mdast-to-hast appends one presentation LF, including for an incomplete fence.
  // Removing exactly that LF preserves intentional blank lines in semantic code.
  const code = text.endsWith("\n") ? text.slice(0, -1) : text;
  const languageClass = Array.isArray(codeNode.properties.className)
    ? codeNode.properties.className.find((value) => String(value).startsWith("language-"))
    : undefined;
  const language = languageClass ? String(languageClass).slice(9) : undefined;
  return (
    <CodeView code={code} title={language} copyable>
      {renderCode?.(code, language)}
    </CodeView>
  );
}

const HEADINGS = [
  { as: "h1", level: 1, className: "mt-6 mb-3" },
  { as: "h2", level: 2, className: "mt-5 mb-3" },
  { as: "h3", level: 3, className: "mt-4 mb-2" },
  { as: "h4", level: 4, className: "mt-3 mb-2" },
  { as: "h5", level: 4, className: "mt-3 mb-2 text-sm" },
  { as: "h6", level: 4, className: "mt-3 mb-2 text-sm font-medium" },
] as const satisfies readonly Pick<HeadingProps, "as" | "level" | "className">[];

function markdownHeading(sourceLevel: number) {
  return function MarkdownHeading({ children }: { children?: ReactNode }) {
    const { headingOffset = 0 } = useContext(MarkdownRenderContext);
    const level = Math.min(sourceLevel + headingOffset, HEADINGS.length);
    return <Heading {...HEADINGS[level - 1]!}>{children}</Heading>;
  };
}

function MarkdownImage({ alt = "", src, title }: { alt?: string; src?: string; title?: string }) {
  const { images } = useContext(MarkdownRenderContext);
  const messages = useMessages().markdownView;
  if (images === "render" && src) {
    return (
      <img
        alt={alt}
        src={src}
        title={title}
        loading="lazy"
        className="h-auto max-w-full rounded-md"
      />
    );
  }
  return <span>{alt ? messages.image({ alt }) : messages.imageWithoutAlt}</span>;
}

function MarkdownTable({ children }: { children?: ReactNode }) {
  const messages = useMessages().markdownView;
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={messages.table}
      className="my-3 max-w-full overflow-x-auto"
    >
      <table className="border-line w-full border-collapse border text-sm [overflow-wrap:normal]">
        {children}
      </table>
    </div>
  );
}

// Stable element components keep code actions mounted when content or highlighting changes.
const COMPONENTS: Components = {
  h1: markdownHeading(1),
  h2: markdownHeading(2),
  h3: markdownHeading(3),
  h4: markdownHeading(4),
  h5: markdownHeading(5),
  h6: markdownHeading(6),
  pre: MarkdownCode,
  img: MarkdownImage,
  table: MarkdownTable,
  a: ({ href, children }) => (href ? <Link href={href}>{children}</Link> : <span>{children}</span>),
  code: ({ children }) => (
    <code className="bg-bg-2 rounded-sm px-1 font-mono text-[13px]">{children}</code>
  ),
};
const REMARK_PLUGINS = [remarkGfm];

/** Read Markdown without an agent runtime or a syntax-highlighting dependency (ADR-0085). */
export function MarkdownView({
  content,
  streaming = false,
  headingOffset = 0,
  images = "text",
  className,
  renderCode,
}: MarkdownViewProps) {
  return (
    <MarkdownRenderContext.Provider value={{ headingOffset, images, renderCode }}>
      <div
        data-streaming={streaming || undefined}
        className={cn(
          "text-fg-0 min-w-0 text-sm leading-6 [overflow-wrap:anywhere]",
          "[&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-6",
          "[&_blockquote]:border-line [&_blockquote]:text-fg-2 [&_blockquote]:my-3 [&_blockquote]:border-s-2 [&_blockquote]:ps-4",
          "[&_th]:border-line [&_th]:bg-bg-2 [&_th]:border [&_th]:px-3 [&_th]:py-2 [&_th]:text-start [&_th]:font-semibold",
          "[&_td]:border-line [&_hr]:border-line [&_hr]:my-4 [&_td]:border [&_td]:px-3 [&_td]:py-2",
          "[&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
          className
        )}
      >
        <Markdown
          remarkPlugins={REMARK_PLUGINS}
          skipHtml
          urlTransform={transformUrl}
          components={COMPONENTS}
        >
          {content}
        </Markdown>
      </div>
    </MarkdownRenderContext.Provider>
  );
}
