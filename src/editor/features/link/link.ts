"use client";

import { PasteRule, type Editor } from "@tiptap/core";
import { Link as TiptapLink, type LinkOptions } from "@tiptap/extension-link";
import { LINK_PROTOCOL_PATTERN, safeUrl } from "../../../lib/safe-url.js";

/**
 * `rel` of every Document link: the page that shows the View gives the target neither
 * `opener` nor `Referer`.
 */
export const LINK_REL = "noopener noreferrer";

interface RichLinkOptions extends LinkOptions {
  allowRelativeLinks?: () => boolean;
}

export function allowsRelativeLinks(editor: Editor): boolean {
  return (
    editor.extensionManager.extensions
      .find((extension) => extension.name === RichLink.name)
      ?.options.allowRelativeLinks?.() === true
  );
}

/**
 * A Document link: Tiptap's `Link`, narrowed to the kit's Schema.
 *
 * WHY `extend`, NOT `StarterKit.configure({ link })`. Options cannot strip what is not
 * needed from PARSING. Tiptap reads the `target`, `class`, `title` attributes and a foreign
 * `rel` from the incoming `<a>` itself and returns them. `isAllowedUri` by default lets
 * through relative addresses and a dozen schemes (`ftp`, `tel`, `sms`…). Here the Mark has
 * one attribute, `href`, and `rel` is written on output.
 *
 * THE ADDRESS IS CHECKED ON EVERY INPUT, and the inputs differ:
 *
 * - `<a href>` from `value` and pasted HTML: `parseHTML`, strictly by the Schema;
 * - Markdown (`[text](address)`) arrives as JSON, bypassing `parseHTML`: `parseMarkdown`
 *   drops the link with a foreign address and keeps the text;
 * - an autolink while typing and an address from the clipboard go through linkify, which
 *   often has no scheme (`example.com`). `isAllowedUri` checks those candidates before
 *   linkify adds the scheme. `setLink` and `toggleLink` check the final address on commands;
 * - pasting an address over a selection (`linkOnPaste`) does not call `isAllowedUri` at all:
 *   `shouldAutoLink` covers it;
 * - on output, `renderHTML` checks the address once more. Only a raw `ref.editor` could set a
 *   Mark with a foreign address, and in HTML it leaves without `href`.
 *
 * `Mod+K` and the address popover are not here. They belong to the Tool's button descriptor
 * (`linkTool.tsx`), and the kit binds the button's key (`toolButtons.ts`).
 */
export const RichLink = TiptapLink.extend<RichLinkOptions>({
  addOptions() {
    const parent = this.parent!();
    return {
      ...parent,
      // The Editor does not open a link on click: a click places the caret, as in any text.
      // The address is seen and edited in the popover.
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      defaultProtocol: "https",
      HTMLAttributes: { rel: LINK_REL },
      // Linkify tests bare hosts before it adds the default protocol. Commands separately
      // validate their final href against the Editor's policy.
      isAllowedUri: (url) => !!safeUrl(url, true),
      shouldAutoLink: (url) => !!safeUrl(url, true) && parent.shouldAutoLink(url),
    };
  },

  addAttributes() {
    return {
      href: {
        default: null,
        parseHTML: (element) => element.getAttribute("href")?.trim() ?? null,
        // `rel` is a constant of the output, not an attribute of the Mark: see `renderHTML`.
        renderHTML: (attributes) => ({ href: attributes.href }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "a[href]",
        getAttrs: (dom) =>
          safeUrl(dom.getAttribute("href") ?? "", this.options.allowRelativeLinks?.())
            ? null
            : false,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const href = safeUrl(
      typeof HTMLAttributes.href === "string" ? HTMLAttributes.href : "",
      this.options.allowRelativeLinks?.()
    );
    return ["a", href ? { href, rel: LINK_REL } : { rel: LINK_REL }, 0];
  },

  addCommands() {
    const parent = this.parent!();
    return {
      ...parent,
      setLink: (attributes) => (props) =>
        !!safeUrl(attributes.href, this.options.allowRelativeLinks?.()) &&
        parent.setLink!(attributes)(props),
      toggleLink: (attributes) => (props) =>
        (attributes?.href === undefined ||
          !!safeUrl(attributes.href, this.options.allowRelativeLinks?.())) &&
        parent.toggleLink!(attributes)(props),
    };
  },

  /*
    Tiptap's paste rule links every address-like stretch of pasted text, and two things go wrong
    (OLDSUI-304):

    - TEXT THAT IS ALREADY A LINK. A copy from Word or a web page often shows a short form of the
      address: `<a href="https://example.com/docs?page=1#top">example.com/docs</a>`. The rule found
      `example.com/docs` in the text and set a new Mark over the existing one, so the link lost its
      query and anchor, or its whole address when the text named another page. A stretch that
      already carries a link is the source's link: the rule leaves it alone.
    - THE SCHEME. The rule takes the address from linkify, which writes `http://` for an address
      without a scheme, while the kit's `defaultProtocol` (and the autolink while typing) gives
      `https://`. A bare `example.org` in a paste gets the same `https://` as one typed by hand.
  */
  addPasteRules() {
    const { defaultProtocol } = this.options;
    return (this.parent?.() ?? []).map(
      ({ find, handler }) =>
        new PasteRule({
          // Linkify can recognize only the host suffix of `//example.com` or `./example.com`.
          // The suffix is not a standalone address and must not be rewritten into an https link.
          find:
            typeof find === "function"
              ? (text, event) =>
                  find(text, event)?.filter((match) => !/[/%\\]/.test(text[match.index - 1] ?? ""))
              : find,
          handler: (props) => {
            const { state, range, match } = props;
            // Nothing to do, but not `null`: Tiptap drops the whole paste transaction when any
            // handler returns `null`, and the other addresses of the same paste would stay plain text.
            if (state.doc.rangeHasMark(range.from, range.to, this.type)) return undefined;
            const text = match[0];
            const candidate = match.data?.href;
            const href =
              candidate === `http://${text}` ? `${defaultProtocol}://${text}` : candidate;
            if (typeof href !== "string" || !safeUrl(href, this.options.allowRelativeLinks?.())) {
              return undefined;
            }
            match.data = { ...match.data, href };
            return handler(props);
          },
        })
    );
  },

  addProseMirrorPlugins() {
    const plugins = this.parent?.() ?? [];
    for (const plugin of plugins) {
      const handlePaste = plugin.props.handlePaste;
      if (!handlePaste) continue;
      plugin.props.handlePaste = (view, event, slice) => {
        // A pasted anchor already has its destination, even when its label looks like a URL.
        // Let normal pasting replace the selection with that content.
        let linked = false;
        slice.content.descendants((node) => {
          linked ||= !!this.type.isInSet(node.marks);
          return !linked;
        });
        return !linked && handlePaste.call(plugin, view, event, slice);
      };
    }
    return plugins;
  },

  parseMarkdown(token, helpers) {
    const content = helpers.parseInline(token.tokens ?? []);
    const href = safeUrl(
      typeof token.href === "string" ? token.href : "",
      this.options.allowRelativeLinks?.()
    );
    return href ? helpers.applyMark("link", content, { href }) : content;
  },

  renderMarkdown(node, helpers, ctx) {
    const href = node.attrs?.href;
    if (typeof href !== "string" || !safeUrl(href, this.options.allowRelativeLinks?.())) {
      return helpers.renderChildren(node);
    }
    // Keep literal delimiters inside the destination when Markdown is parsed again.
    const destination = href.replace(/[()<>]/g, "\\$&");
    return this.parent!({ ...node, attrs: { ...node.attrs, href: destination } }, helpers, ctx);
  },
});

/** Looks like an email address without a scheme: `team@example.com`. */
const BARE_EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;

/**
 * Turns the address from the popover field into the link's address, or returns `null` if such
 * a link cannot be in the Document.
 *
 * With relative links enabled, a scheme-less address is kept as entered. Otherwise a bare
 * address gets `https://`, or `mailto:` if it looks like an email address.
 */
export function normalizeLinkInput(input: string, allowRelativeLinks: boolean): string | null {
  const url = safeUrl(input, true);
  if (!url || /\s/.test(url)) return null;
  if (allowRelativeLinks || LINK_PROTOCOL_PATTERN.test(url)) return url;
  if (/^[/#?.]/.test(url)) return null;
  return BARE_EMAIL.test(url) ? `mailto:${url}` : `https://${url}`;
}
