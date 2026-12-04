---
"@olddevs/ui": minor
---

Set `allowRelativeLinks` on `RichTextEditor` and in the server's `sanitizeRichText` options to preserve relative paths and fragment links in HTML and Markdown. The lightweight `@olddevs/ui/editor/schema` entry also exports `isAllowedLinkHref` for checking individual destinations.
