// Small helpers shared by the build and the checks.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text for use in HTML content and attribute values. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** "Midas' Touch" -> "midas-touch", "Lonsdaleite Leecher (Left)" -> "lonsdaleite-leecher-left". */
export function slugify(name) {
  return String(name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** Gives each id a slug from its name; a repeated or unusable slug gets the id added. */
export function uniqueSlugs(entries, prefix) {
  const taken = new Set();
  const out = new Map();
  for (const { id, name } of entries) {
    let slug = slugify(name);
    if (!slug || /^\d+$/.test(slug)) slug = `${prefix}-${id}`;
    if (taken.has(slug)) slug = `${slug}-${slugify(String(id))}`;
    while (taken.has(slug)) slug = `${slug}-x`;
    taken.add(slug);
    out.set(id, slug);
  }
  return out;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})/;

/** Parses "2026-12-11" (or a full ISO time) as a UTC date. */
export function parseDate(iso) {
  if (typeof iso !== "string") return null;
  const m = DAY.exec(iso);
  if (!m) return null;
  const date = iso.length > 10 ? new Date(iso) : new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Dec 11, 2026", or "Fri, Dec 11, 2026" with weekday. */
export function fmtDate(iso, { weekday = false } = {}) {
  const date = parseDate(iso);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    weekday: weekday ? "short" : undefined,
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** "Dec 11" */
export function fmtShortDate(iso) {
  const date = parseDate(iso);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

export function fmtNumber(n) {
  return typeof n === "number" ? n.toLocaleString("en-US") : String(n ?? "");
}

export function plural(n, one, many = `${one}s`) {
  return `${fmtNumber(n)} ${n === 1 ? one : many}`;
}

/** Joins ["a", "b", "c"] as "a, b and c". */
export function joinWords(list) {
  const words = list.filter(Boolean);
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

export function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * First sentence-ish excerpt of marked-up text, as plain text, for descriptions.
 * `names.link(target)` and `names.tier(id)` give the text a link or tier chip shows.
 */
export function plainExcerpt(text, max = 180, names = {}) {
  const plain = String(text ?? "")
    .replace(/\[\[([^\]]*)\]\]/g, (_, inner) => {
      const bar = inner.indexOf("|");
      if (bar >= 0) return inner.slice(bar + 1);
      return names.link ? names.link(inner) : inner.replace(/^[a-z]+:/, "").split("/").pop();
    })
    .replace(/<tier>\s*(\d+)\s*<\/tier>/g, (_, id) => (names.tier ? names.tier(Number(id)) : id))
    .replace(/<\/?tier>/g, "")
    .replace(/\*\*/g, "")
    .replace(/(^|[^\p{L}\p{N}_])x(?=\d)/gu, "$1×")
    .replace(/^\s*-\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

/** A short stable hash, used to bust caches of CSS and JS. */
export async function shortHash(text) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(text).digest("hex").slice(0, 10);
}
