import sanitize from "sanitize-html";

// Sanear únicamente la representación. Se preserva el original del diario.
export function safeNote(html: string) {
  return sanitize(html, {
    allowedTags: ["p","br","b","strong","em","i","u","s","strike","del","mark","span","div","blockquote","pre","code","h1","h2","h3","h4","ol","ul","li","sub","sup","a"],
    allowedAttributes: { a: ["href","rel"], ol: ["start"], li: ["data-list"], "*": ["dir","style"] },
    allowedStyles: { "*": {
      "text-align": [/^(left|right|center|justify)$/],
      "color": [/^#[a-f0-9]{3,8}$/i, /^rgb\\([0-9, ]+\\)$/],
      "background-color": [/^#[a-f0-9]{3,8}$/i, /^rgb\\([0-9, ]+\\)$/],
      "text-decoration": [/^(underline|line-through)$/],
    }},
    allowedSchemes: ["https","mailto"],
    allowProtocolRelative: false,
    transformTags: { a: sanitize.simpleTransform("a", {rel:"noreferrer noopener"}) },
  });
}
