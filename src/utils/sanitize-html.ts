// Shows stored email HTML inside Kyra without running anything in it: allowlisted tags,
// no event handlers, links / images over http(s) only. Mirrors crm-backend utils/html-sanitize.ts.

const ALLOWED = new Set(["P", "BR", "DIV", "SPAN", "STRONG", "B", "EM", "I", "U", "S", "STRIKE", "SUB", "SUP", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "CODE", "H1", "H2", "H3", "H4", "A", "IMG", "HR", "TABLE", "THEAD", "TBODY", "TR", "TD", "TH"]);
const DROP = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "NOSCRIPT", "TEMPLATE", "SVG", "MATH", "FORM", "TEXTAREA", "SELECT", "HEAD", "TITLE", "LINK", "META"]);

const safeUrl = (value: string, mailto: boolean) => {
  // Control characters and spaces are stripped on purpose: browsers ignore them, so "java\tscript:" would slip past.
  // eslint-disable-next-line no-control-regex
  const compact = value.replace(/[\u0000- ]+/g, "").toLowerCase();
  return compact.startsWith("https://") || compact.startsWith("http://") || (mailto && compact.startsWith("mailto:"));
};

export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === "undefined") return "";
  const doc = new DOMParser().parseFromString(`<body>${html ?? ""}</body>`, "text/html");
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      if (DROP.has(child.tagName)) {
        child.remove();
        continue;
      }
      if (!ALLOWED.has(child.tagName)) {
        walk(child);
        child.replaceWith(...Array.from(child.childNodes));
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        const keep =
          (child.tagName === "A" && name === "href" && safeUrl(attr.value, true)) ||
          (child.tagName === "IMG" && name === "src" && safeUrl(attr.value, false)) ||
          (child.tagName === "IMG" && (name === "alt" || name === "width" || name === "height")) ||
          (name === "style" && !/url\s*\(|expression|javascript:/i.test(attr.value)) ||
          ((child.tagName === "TD" || child.tagName === "TH") && name === "colspan");
        if (!keep) child.removeAttribute(attr.name);
      }
      if (child.tagName === "A") {
        child.setAttribute("target", "_blank");
        child.setAttribute("rel", "noopener noreferrer");
      }
      if (child.tagName === "IMG" && !child.getAttribute("src")) {
        child.remove();
        continue;
      }
      walk(child);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
