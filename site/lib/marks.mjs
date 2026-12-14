// The writing marks from docs/PAGES.md: **bold**, x5 -> ×5, [[links]],
// <tier>n</tier> chips, "- " bullets and blank-line paragraphs. Everything
// else is plain text and is escaped.
import { resolveLink } from "./model.mjs";
import { esc } from "./util.mjs";

const TOKEN = /\[\[([^\]\n]*)\]\]|<tier>([^<\n]*)<\/tier>|\*\*/g;
const WORD = /[\p{L}\p{N}_]/u;

function textHtml(s, prevChar) {
  return esc(s).replace(/(^|[^\p{L}\p{N}_])x(?=\d)/gu, (all, pre, offset) => {
    if (offset === 0 && pre === "" && WORD.test(prevChar)) return all;
    return `${pre}×`;
  });
}

/** Renders one line of text with its inline marks. */
export function renderInline(text, ctx) {
  const src = String(text ?? "");
  let out = "";
  let last = 0;
  let bold = false;
  let prev = "";
  for (const match of src.matchAll(TOKEN)) {
    const plain = src.slice(last, match.index);
    out += textHtml(plain, prev);
    if (plain) prev = plain.at(-1);
    if (match[0] === "**") {
      out += bold ? "</b>" : "<b>";
      bold = !bold;
    } else if (match[1] !== undefined) {
      out += linkHtml(match[1], ctx);
      prev = "a";
    } else {
      out += tierChipHtml(match[2], ctx);
      prev = "a";
    }
    last = match.index + match[0].length;
  }
  out += textHtml(src.slice(last), prev);
  if (bold) out += "</b>";
  return out;
}

function linkHtml(inner, ctx) {
  const r = resolveLink(ctx.m, inner);
  const text = textHtml(r.text, "");
  if (!r.ok || !r.href) return `<span class="ml">${text}</span>`;
  if (r.item) return `<a class="il" href="${esc(r.href)}">${ctx.itemIcon(r.item, "r-in")}<span>${text}</span></a>`;
  return `<a href="${esc(r.href)}">${text}</a>`;
}

function tierChipHtml(content, ctx) {
  const value = content.trim();
  if (!/^\d+$/.test(value)) return textHtml(content, "");
  return ctx.tierChip(Number(value));
}

/** Splits text into paragraphs and bullet lists. */
export function parseBlocks(text) {
  const blocks = [];
  let cur = null;
  for (const raw of String(text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    if (!raw.trim()) {
      cur = null;
      continue;
    }
    const bullet = /^\s*-\s+(.*)$/.exec(raw);
    if (bullet) {
      if (cur?.type !== "ul") {
        cur = { type: "ul", items: [] };
        blocks.push(cur);
      }
      cur.items.push(bullet[1].trim());
    } else if (cur?.type === "ul" && /^\s/.test(raw)) {
      cur.items[cur.items.length - 1] += ` ${raw.trim()}`;
    } else if (cur?.type === "p") {
      cur.text += ` ${raw.trim()}`;
    } else {
      cur = { type: "p", text: raw.trim() };
      blocks.push(cur);
    }
  }
  return blocks;
}

/** Renders text as paragraphs and lists. */
export function renderBlocks(text, ctx) {
  return parseBlocks(text)
    .map((b) => (b.type === "p" ? `<p>${renderInline(b.text, ctx)}</p>` : `<ul>${b.items.map((i) => `<li>${renderInline(i, ctx)}</li>`).join("")}</ul>`))
    .join("");
}

/** Renders text on one line, for table cells and short notes. */
export function renderFlat(text, ctx) {
  return parseBlocks(text)
    .map((b) => (b.type === "p" ? renderInline(b.text, ctx) : b.items.map((i) => renderInline(i, ctx)).join("<br>")))
    .join("<br>");
}

const HTML_TAG = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>/g;
const HTML_HINT = {
  b: "Write **bold** instead.",
  strong: "Write **bold** instead.",
  br: "Leave a blank line for a new paragraph instead.",
  p: "Leave a blank line for a new paragraph instead.",
  li: 'Start a line with "- " for a bullet point instead.',
  ul: 'Start a line with "- " for a bullet point instead.',
  a: "Link with [[...]] instead, like [[item:260]] or [[guide:reincarnating]].",
};

/**
 * Checks the marks in one piece of text.
 * @returns {{ needle: string, message: string }[]}
 */
export function lintMarks(text, m) {
  const problems = [];
  const src = String(text);

  for (const match of src.matchAll(/\[\[([^\]\n]*)\]\]/g)) {
    const r = resolveLink(m, match[1]);
    if (!r.ok) problems.push({ needle: match[0], message: r.error });
  }
  const withoutLinks = src.replace(/\[\[([^\]\n]*)\]\]/g, (s) => " ".repeat(s.length));
  if (withoutLinks.includes("[[")) problems.push({ needle: "[[", message: "A [[ link is not closed with ]] on the same line." });
  else if (withoutLinks.includes("]]")) problems.push({ needle: "]]", message: "There is a ]] without a [[ before it." });

  for (const match of src.matchAll(/<tier>([^<\n]*)<\/tier>/g)) {
    const value = match[1].trim();
    if (!/^\d+$/.test(value)) {
      problems.push({ needle: match[0], message: `<tier> takes a tier id, like <tier>6</tier>, not "${value}".` });
    } else if (m.has.tiers && !m.tiers.has(Number(value))) {
      problems.push({ needle: match[0], message: `There is no tier ${value} in the game data.` });
    }
  }

  const withoutTiers = withoutLinks.replace(/<tier>[^<\n]*<\/tier>/g, (s) => " ".repeat(s.length));
  for (const match of withoutTiers.matchAll(HTML_TAG)) {
    const tag = match[1].toLowerCase();
    if (tag === "tier") {
      problems.push({ needle: match[0], message: "A <tier> chip needs both <tier> and </tier> on the same line, like <tier>6</tier>." });
    } else {
      problems.push({ needle: match[0], message: `HTML like ${match[0]} isn't allowed; only <tier> is. ${HTML_HINT[tag] ?? "Use the marks in CONTRIBUTING.md."}` });
    }
  }

  const stars = withoutTiers.match(/\*\*/g)?.length ?? 0;
  if (stars % 2) problems.push({ needle: "**", message: "A ** is not closed. Bold text goes between two pairs: **like this**." });

  for (const match of src.matchAll(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g)) {
    problems.push({ needle: match[0], message: "Links like [text](https://...) don't work here. Link to wiki pages with [[...]]." });
  }
  return problems;
}
