// Group these grammars together. The measured highlighter bundle compresses about
// 3.4 kB smaller in this order than when the grammar imports are alphabetized.
import bash from "highlight.js/lib/languages/bash";
import sql from "highlight.js/lib/languages/sql";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import ini from "highlight.js/lib/languages/ini";
import diff from "highlight.js/lib/languages/diff";
import css from "highlight.js/lib/languages/css";
import go from "highlight.js/lib/languages/go";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import python from "highlight.js/lib/languages/python";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import { createLowlight } from "lowlight";
import { CODE_LANGUAGES, type CodeLanguageGrammar, type CodeLanguageId } from "./codeLanguages.js";

/**
 * Code block highlighter: lowlight with the highlight.js grammars (ADR-0051). One instance serves
 * both the Editor and the server helper `highlightCodeBlocks`, so the tokens in an edit and on the
 * view page are tokenized by the same grammar.
 *
 * Import the supported grammars individually so consumers download only those grammars.
 * The `Record` keyed by `CodeLanguageGrammar` makes every grammar referenced by
 * `codeLanguages.ts` a build-time requirement.
 *
 * The module is safe on the server: lowlight and the grammars are plain JS with no DOM and no
 * React, and the Editor engine is not here.
 */
const GRAMMARS: Record<CodeLanguageGrammar, typeof python> = {
  bash,
  css,
  diff,
  dockerfile,
  go,
  ini,
  javascript,
  json,
  markdown,
  python,
  sql,
  typescript,
  xml,
  yaml,
};

export const codeLowlight = createLowlight(GRAMMARS);

/** lowlight token tree (hast): a root, `span`s with `className`, and text. */
export type HighlightTree = ReturnType<typeof codeLowlight.highlight>;

/** Tokens of code in a Document's code block language. The language must come from `CODE_LANGUAGES`. */
export function highlightCode(language: CodeLanguageId, code: string): HighlightTree {
  const { grammar } = CODE_LANGUAGES.find(({ id }) => id === language)!;
  return codeLowlight.highlight(grammar, code);
}
