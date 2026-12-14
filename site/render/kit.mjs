// Shared building blocks for the page templates. Every function returns HTML.
import { renderBlocks, renderFlat, renderInline } from "../lib/marks.mjs";
import { resolveLink, SITE } from "../lib/model.mjs";
import { esc, fmtNumber, plainExcerpt } from "../lib/util.mjs";

export const ICON = {
  pencil: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg>',
  glass: '<svg class="glass" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>',
  glassSmall: '<svg class="glass" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>',
  info: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#7fe0f2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 7.5h.01"></path></svg>',
  tag: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#ffb09d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"></path><circle cx="7.5" cy="7.5" r="1.5"></circle></svg>',
  box: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#ffb09d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"></path><path d="M3 8l9 5 9-5"></path><path d="M12 13v8"></path></svg>',
  calendar: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#ffb09d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>',
};

/** The render context: what every template needs to draw links, icons and marks. */
export function createContext(m, { icons = new Set(), assets }) {
  const r = { m, icons, assets, site: SITE };
  r.gradient = (tierId) => m.tierGradient(tierId);
  r.itemIcon = (item, cls = "r-sm", { lazy = true } = {}) => ringHtml(r, item, cls, lazy);
  r.tierChip = (id) => {
    const name = m.tierName(id);
    const href = m.url.tier(id);
    const inner = `<span class="dot" style="--g:${esc(m.tierGradient(id))}"></span>${esc(name)}`;
    return href ? `<a class="chip tchip" href="${esc(href)}">${inner}</a>` : `<span class="chip tchip">${inner}</span>`;
  };
  r.block = (text) => renderBlocks(text, r);
  r.inline = (text) => renderInline(text, r);
  r.flat = (text) => renderFlat(text, r);
  const names = { link: (raw) => resolveLink(m, raw).text, tier: (id) => m.tierName(id) };
  r.excerpt = (text, max) => plainExcerpt(text, max, names);
  return r;
}

function initials(name) {
  const words = String(name ?? "?").replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

function ringHtml(r, item, cls, lazy) {
  const g = r.m.tierGradient(item?.tier);
  const icon = item?.icon !== null && item?.icon !== undefined ? String(item.icon) : null;
  const inner = icon && r.icons.has(icon)
    ? `<img src="${esc(r.m.base)}icons/${esc(icon)}.png" alt="" width="150" height="150"${lazy ? ' loading="lazy"' : ""} decoding="async">`
    : `<span class="ph" aria-hidden="true">${esc(initials(item?.name))}</span>`;
  return `<span class="ring ${cls}" style="--g:${esc(g)}">${inner}</span>`;
}

/** Ring for a box: boxes have no tier, so they get a neutral frame. */
export function boxRing(r, box, cls = "r-sm") {
  const icon = box?.icon !== null && box?.icon !== undefined ? String(box.icon) : null;
  const inner = icon && r.icons.has(icon)
    ? `<img src="${esc(r.m.base)}icons/${esc(icon)}.png" alt="" width="150" height="150" loading="lazy" decoding="async">`
    : `<span class="ph" aria-hidden="true">${esc(initials(box?.name))}</span>`;
  return `<span class="ring ${cls}" style="--g:linear-gradient(135deg,#ffb09d,#7fe0f2)">${inner}</span>`;
}

export function dotChip(r, tierId) {
  const href = r.m.url.tier(tierId);
  const inner = `<span class="dot" style="--g:${esc(r.gradient(tierId))}"></span>${esc(r.m.tierName(tierId))}`;
  return href ? `<a class="chip" href="${esc(href)}">${inner}</a>` : `<span class="chip">${inner}</span>`;
}

export function chip(text, href, cls = "chip") {
  return href ? `<a class="${cls}" href="${esc(href)}">${esc(text)}</a>` : `<span class="${cls}">${esc(text)}</span>`;
}

export function crumbs(list) {
  const items = list.map((c, i) => {
    const last = i === list.length - 1;
    const sep = last ? "" : '<li aria-hidden="true">/</li>';
    if (last) return `<li aria-current="page">${esc(c.text)}</li>`;
    return `${c.href ? `<li><a href="${esc(c.href)}">${esc(c.text)}</a></li>` : `<li>${esc(c.text)}</li>`}${sep}`;
  });
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.join("")}</ol></nav>`;
}

/** GitHub links for a page file: edit it, or start it when it doesn't exist yet. */
export function editLinks(r, { file, starter, folder, name }) {
  const repo = SITE.repo;
  const branch = SITE.branch;
  if (file) {
    return {
      edit: `${repo}/edit/${branch}/${file}`,
      history: `${repo}/commits/${branch}/${file}`,
      exists: true,
      path: file,
    };
  }
  const query = `filename=${encodeURIComponent(name)}&value=${encodeURIComponent(starter)}`;
  return { edit: `${repo}/new/${branch}/${folder}?${query}`, history: null, exists: false, path: `${folder}/${name}` };
}

export function editPill(links, label = "Edit this page") {
  return `<a class="pill" href="${esc(links.edit)}" rel="nofollow">${ICON.pencil}${esc(links.exists ? label : "Write this page")}</a>`;
}

export function historyLink(links) {
  return links.history ? `<a href="${esc(links.history)}" rel="nofollow">Page history</a>` : "";
}

export function stats(list) {
  const rows = list.filter((s) => s && s.value !== undefined && s.value !== null && s.value !== "");
  if (!rows.length) return "";
  return `<dl class="stats">${rows.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${s.html ?? esc(s.value)}</dd></div>`).join("")}</dl>`;
}

export function callout(r, c) {
  if (!c) return "";
  return `<div class="callout" role="note">${ICON.info}<div class="prose"><span class="ct">${esc(c.title)}</span>${r.block(c.text)}</div></div>`;
}

export function valueText(item) {
  return item?.value?.text ?? "";
}

/** A row card: ring, name and a line of text that may hold marks. */
export function rowCard(r, item, noteHtml, size = "r-md") {
  const href = r.m.url.item(item.id);
  return `<li><a class="row-link lift" href="${esc(href)}">${r.itemIcon(item, size)}<span><span class="name">${esc(item.name)}</span>${noteHtml ? `<span class="meta">${noteHtml}</span>` : ""}</span></a></li>`;
}

/**
 * The item grid (design A, picked Dec 14, 2026): each item's icon in its tier border, with its
 * name under it. Entries are items, or { item, sub, attrs }: sub is one short line under the
 * name, kept for numbers a page is about (a box's chance, a tag's strength, a recipe's amount);
 * attrs are extra attributes for the <li>. Past `limit` items, the rest wait for "Show all".
 */
export function itemGrid(r, entries, { id = "", label = "", limit = 0 } = {}) {
  const tiles = entries.map((entry, i) => {
    const wrapped = entry && entry.item !== undefined;
    const item = wrapped ? entry.item : entry;
    const sub = wrapped && entry.sub ? `<span class="sub">${esc(entry.sub)}</span>` : "";
    const attrs = `${wrapped && entry.attrs ? entry.attrs : ""}${limit && i >= limit ? " data-more" : ""}`;
    const title = item.name.length > 30 ? ` title="${esc(item.name)}"` : "";
    return `<li${attrs}><a class="gtile" href="${esc(r.m.url.item(item.id))}"${title}>${r.itemIcon(item, "r-tile")}<span class="nm">${esc(item.name)}</span>${sub}</a></li>`;
  });
  const more = limit && entries.length > limit
    ? `<div class="center"><button type="button" class="pill lg" data-show-all="${esc(id)}">Show all ${fmtNumber(entries.length)} items</button></div>`
    : "";
  return `<ul class="igrid"${id ? ` id="${esc(id)}"` : ""}${label ? ` aria-label="${esc(label)}"` : ""}>${tiles.join("")}</ul>${more}`;
}

/** Type filter buttons for an item grid. */
export function typeFilter(items, tableId) {
  const counts = new Map();
  for (const it of items) counts.set(it.type, (counts.get(it.type) ?? 0) + 1);
  if (counts.size < 2) return "";
  const buttons = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([type, n]) => `<button type="button" class="pill soft" aria-pressed="false" data-type="${esc(type)}">${esc(pluralType(type))} ${fmtNumber(n)}</button>`);
  return `<div class="seg" role="group" aria-label="Show" data-filter="${esc(tableId)}"><button type="button" class="pill soft" aria-pressed="true" data-type="">All ${fmtNumber(items.length)}</button>${buttons.join("")}</div>`;
}

export function pluralType(type) {
  const t = String(type ?? "");
  if (!t) return "Other";
  if (/(s|x|ch|sh)$/i.test(t)) return `${t}es`;
  if (/[^aeiou]y$/i.test(t)) return `${t.slice(0, -1)}ies`;
  return `${t}s`;
}

/** One page-file section: heading, writing, and its optional table, data list and callout. */
export function sectionHtml(r, section, id, { level = "h2" } = {}) {
  const parts = [`<${level} class="${level === "h2" ? "h2" : "h3"}" id="${esc(id)}">${esc(section.title)}</${level}>`];
  parts.push(`<div class="prose" style="margin-top:14px">${r.block(section.text)}</div>`);
  if (section.table) parts.push(writtenTable(r, section.table));
  if (section.show) parts.push(showList(r, section.show));
  if (section.callout) parts.push(callout(r, section.callout));
  return `<section class="section" aria-labelledby="${esc(id)}">${parts.join("")}</section>`;
}

function writtenTable(r, table) {
  const head = table.columns.map((c, i) => `<th scope="col"${i ? "" : ""}>${esc(c)}</th>`).join("");
  const rows = table.rows.map((row) => `<tr>${row.map((cell, i) => (i === 0 ? `<th scope="row">${r.flat(String(cell))}</th>` : `<td>${r.flat(String(cell))}</td>`)).join("")}</tr>`).join("");
  const width = table.columns.length > 2 ? "w620" : "w420";
  return `<div class="tbl r14"><table class="t ${width}"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** A `show:` list, built from the game data. Without data it is left out. */
export function showList(r, show) {
  const m = r.m;
  let items = [];
  if (show.items) items = show.items.map((id) => m.items.get(id)).filter(Boolean);
  else if (show.tier !== undefined) items = [...m.items.values()].filter((i) => i.tier === show.tier);
  else if (show.tag !== undefined) items = [...m.items.values()].filter((i) => i.effects.some((e) => e.tag === show.tag));
  else if (show.box !== undefined) {
    const box = m.boxes.get(String(show.box));
    items = (box?.contents ?? []).map((c) => m.items.get(c.item)).filter(Boolean);
  } else if (show.event !== undefined) {
    const ev = m.findEvent(show.event);
    items = eventItems(m, ev);
  }
  if (!items.length) return "";
  if (!show.items) items = sortItems(m, items);
  return itemGrid(r, items);
}

export function eventItems(m, ev) {
  if (!ev?.data) return [];
  const ids = new Set(ev.data.items ?? []);
  for (const item of m.items.values()) if (item.event === ev.data.id) ids.add(item.id);
  return [...ids].map((id) => m.items.get(id)).filter(Boolean);
}

/** Game order: tier order, then life, then id. */
export function sortItems(m, items) {
  return [...items].sort((a, b) => (m.tiers.get(a.tier)?.order ?? 1e6) - (m.tiers.get(b.tier)?.order ?? 1e6) || (a.rolls?.fromLife ?? -1) - (b.rolls?.fromLife ?? -1) || a.id - b.id);
}

export function sectionId(title, used) {
  let id = String(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
  if (/^\d/.test(id)) id = `s-${id}`;
  let n = 2;
  const base = id;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

export function toc(entries, label, editHtml = "") {
  if (!entries.length && !editHtml) return "";
  return `<nav class="toc sticky" aria-label="${esc(label)}"><p class="label">${esc(label)}</p><ol>${entries.map((e) => `<li><a href="#${esc(e.id)}">${esc(e.title)}</a></li>`).join("")}</ol>${editHtml}</nav>`;
}

export function guideColor(category) {
  return { Basics: "#7fe0f2", Items: "#ff7a59", Progression: "#b48cff", Systems: "#3ee48c", Events: "#ffb09d" }[category] ?? "#7fe0f2";
}

/** The "Edit this page" footer box. */
export function aboutBox(r, links, { what = "The words on this page" } = {}) {
  const meta = r.m.data.meta;
  const synced = meta?.publishedAt ? ` Stats update with each game version; these are from version ${esc(fmtNumber(meta.placeVersion))}.` : "";
  const where = links.exists
    ? `${esc(what)} live in <code>${esc(links.path)}</code>.${synced}`
    : `No one has written this page yet. Its words would live in <code>${esc(links.path)}</code>.${synced}`;
  return `<section class="about" aria-labelledby="about-page"><div><h2 class="h2" id="about-page">Spotted a mistake?</h2><p>${where}</p></div><a class="btn" href="${esc(links.edit)}" rel="nofollow">${links.exists ? "Suggest an edit" : "Write this page"}</a></section>`;
}
