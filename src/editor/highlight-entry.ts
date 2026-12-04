/**
 * Lightweight entry point `@olddevs/ui/editor/highlight`: code highlighting without
 * the Editor, and nothing else.
 *
 * - `highlightCodeBlocks` — server-side highlighting of the code Blocks in a saved
 *   Document for `RichTextView` (ADR-0051).
 * - `highlightCodeNodes` — tokens as React nodes for the `children` of `CodeView`
 *   (ADR-0052).
 *
 * The separate entry point limits lowlight, the highlight.js core and the grammars to
 * consumers of the helper. RichTextView and CodeView receive the highlighted HTML or nodes.
 * The module graph of the entry point is guarded by `tests/editor-highlight-entry.test.ts`.
 *
 * There is no `"use client"` directive: the module only re-exports server-safe
 * functions.
 */
export { highlightCodeBlocks } from "./features/code/highlight.js";
export { highlightCodeNodes } from "./features/code/highlightNodes.js";
