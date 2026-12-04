export const LINK_PROTOCOLS = ["http", "https", "mailto"] as const;
export const LINK_PROTOCOL_PATTERN = /^(?:https?|mailto):/i;
export const IMAGE_PROTOCOL_PATTERN = /^https?:/i;

const CONTROL_OR_BACKSLASH = /[\p{Cc}\\]/u;
const COLON_IN_FIRST_SEGMENT = /^[^/?#]*:/;
const URL_ENTITIES = {
  amp: "&",
  bsol: "\\",
  colon: ":",
  newline: "\n",
  percnt: "%",
  sol: "/",
  tab: "\t",
} as const;

/** Some Markdown parsers leave character references in link destinations. */
function decodeUrlEntities(value: string): string {
  return value.replace(
    /&(#x[\da-f]+|#\d+|amp|bsol|colon|newline|percnt|sol|tab);/gi,
    (entity: string, name: string) => {
      const lower = name.toLowerCase();
      if (!lower.startsWith("#")) return URL_ENTITIES[lower as keyof typeof URL_ENTITIES];
      const code = Number(lower.replace(/^#x/, "0x").replace(/^#/, ""));
      return code < 128 ? String.fromCharCode(code) : entity;
    }
  );
}

/** Validate decoded delimiters and schemes without changing the address used for navigation. */
export function safeUrl(
  value: string,
  allowRelativeLinks = false,
  protocol = LINK_PROTOCOL_PATTERN
): string {
  const url = value.trim();
  if (!url || CONTROL_OR_BACKSLASH.test(value) || url.includes(" ")) return "";
  let decoded: string;
  try {
    decoded = decodeURIComponent(decodeUrlEntities(url));
  } catch {
    return "";
  }
  // A percent sign can itself be escaped. Check nested ASCII escapes for URL delimiters.
  const structural = decodeUrlEntities(
    decoded.replace(/%(?:25)*([0-7][\da-f])/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )
  );
  if (CONTROL_OR_BACKSLASH.test(decoded) || CONTROL_OR_BACKSLASH.test(structural)) return "";
  const resolved = structural.trimStart();
  if (url.startsWith("//") || resolved.startsWith("//")) return "";
  if (protocol.test(url)) return url;
  return allowRelativeLinks &&
    !COLON_IN_FIRST_SEGMENT.test(url) &&
    !COLON_IN_FIRST_SEGMENT.test(resolved)
    ? url
    : "";
}
