// Item tag, tier and box pages: tables from the game data around the page file's writing.
import { esc, fmtNumber } from "../lib/util.mjs";
import { gamePage } from "./layout.mjs";
import { priceText } from "./item.mjs";
import {
  aboutBox, boxRing, crumbs, editLinks, editPill, historyLink, ICON, itemsTable, pluralType,
  rowCard, sectionHtml, sectionId, sortItems, stats, typeFilter,
} from "./kit.mjs";

function sectionsHtml(r, sections, used = new Set()) {
  return (sections ?? []).map((s) => sectionHtml(r, s, sectionId(s.title, used))).join("");
}

function head(r, { tile, eyebrow, name, links }) {
  return `<div class="head">${tile}<div class="grow"><p class="eyebrow">${esc(eyebrow)}</p><h1 class="title${name.length > 26 ? " long" : ""}">${esc(name)}</h1></div><div class="actions">${editPill(links)}${historyLink(links)}</div></div>`;
}

function fmtParam(v) {
  return typeof v === "number" ? fmtNumber(v) : String(v ?? "");
}

// ---------------------------------------------------------------- tags

/** Plain words of a marked-up text: links read as their text, bold marks and punctuation dropped. */
function plainWords(text) {
  return String(text ?? "")
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1")
    .replace(/\[\[(?:[a-z]+:)?([^\]]*)\]\]/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/[^a-z0-9]+/gi, " ")
    .trim()
    .toLowerCase();
}

/** True when two texts say the same thing: one holds the other, or they open with the same words. */
function repeatsText(a, b) {
  const x = plainWords(a);
  const y = plainWords(b);
  if (!x || !y) return false;
  return x.includes(y) || y.includes(x) || x.slice(0, 80) === y.slice(0, 80);
}

export function tagStarter(key) {
  return `# The words for the ${key} item tag. CONTRIBUTING.md lists the marks you can use.
tag: ${key}
summary: |

`;
}

export function renderTag(r, key) {
  const m = r.m;
  const tag = m.tags.get(key) ?? null;
  const pageFile = m.tagPages.get(key) ?? null;
  const page = pageFile?.data ?? {};
  const name = tag?.name ?? key;
  const slug = m.tagSlug(key);
  const links = editLinks(r, { file: pageFile?.file, starter: tagStarter(key), folder: `games/${m.game}/pages/tags`, name: `${slug}.yml` });

  const column = page.column ?? null;
  const rows = [...m.items.values()]
    .filter((i) => i.effects.some((e) => e.tag === key))
    .map((item) => {
      const effect = item.effects.find((e) => e.tag === key);
      const raw = column ? effect.params[column.param - 1] : undefined;
      return { item, effect, raw, extra: raw === undefined ? null : `${fmtParam(raw)}${column?.suffix ?? ""}` };
    });
  const numeric = column && rows.some((x) => typeof x.raw === "number");
  const order = new Map(sortItems(m, rows.map((x) => x.item)).map((it, i) => [it.id, i]));
  rows.sort((a, b) => (numeric ? (typeof a.raw === "number" ? a.raw : Infinity) - (typeof b.raw === "number" ? b.raw : Infinity) : 0) || order.get(a.item.id) - order.get(b.item.id));

  const example = rows[0];
  const intro = [];
  if (page.summary) intro.push(`<div class="prose lead">${r.block(page.summary)}</div>`);
  // The game's own tag text, unless the page's summary already says the same thing.
  if (tag?.text && !repeatsText(page.summary, tag.text)) intro.push(`<div class="prose" style="margin-top:14px">${r.block(tag.text)}</div>`);
  const figure = example
    ? `<figure class="card" style="flex:1 1 340px;margin:0;padding:22px 24px"><figcaption style="display:flex;align-items:center;gap:12px;font-size:14px;color:rgba(255,255,255,.65)">${r.itemIcon(example.item, "r-sm")}On ${esc(example.item.name)} it reads:</figcaption>${String(example.effect.text ?? "").split(/\n+/).filter(Boolean).map((l, i) => `<p style="margin:${i ? "8px 0 0;font-size:15px;font-style:italic;color:rgba(255,255,255,.7)" : "14px 0 0"}">${r.inline(l)}</p>`).join("")}</figure>`
    : "";
  const top = intro.length || figure ? `<div style="display:flex;flex-wrap:wrap;gap:32px 48px;margin-top:28px"><div style="flex:999 1 520px;min-width:0">${intro.join("")}</div>${figure}</div>` : "";

  const nums = rows.map((x) => x.raw).filter((v) => typeof v === "number");
  const range = nums.length ? (Math.min(...nums) === Math.max(...nums) ? `${fmtParam(nums[0])}${column.suffix ?? ""}` : `${fmtParam(Math.min(...nums))}${column.suffix ?? ""} to ${fmtParam(Math.max(...nums))}${column.suffix ?? ""}`) : null;
  const tiers = new Set(rows.map((x) => x.item.tier));
  const tiles = m.has.items ? stats([
    { label: `Items with ${name}`, value: fmtNumber(rows.length) },
    column && range ? { label: column.label, value: range } : null,
    rows.length ? { label: "Tiers", value: fmtNumber(tiers.size) } : null,
  ]) : "";

  const table = rows.length
    ? `<section class="section" aria-labelledby="tag-items"><h2 class="h2" id="tag-items">Every item with ${esc(name)}</h2><p class="sub">${numeric ? `Sorted by ${esc(column.label.toLowerCase())}, lowest first. ` : ""}This table is built from the game, so it is always current.</p>${itemsTable(r, rows, { id: "tag-items-table", columns: column ? ["item", "tier", "type", "value", "extra"] : ["item", "tier", "type", "value"], extra: column, width: "w780", caption: `Items with ${name}` })}</section>`
    : "";

  const lists = (page.lists ?? []).map((list, i) => {
    const entries = list.items.map((e) => {
      const it = m.items.get(e.item);
      if (it) return rowCard(r, it, e.note ? r.inline(e.note) : esc([m.tierName(it.tier), it.type].filter(Boolean).join(" · ")));
      return `<li><span class="row-link"><span><span class="name">${esc(`Item ${e.item}`)}</span>${e.note ? `<span class="meta">${r.inline(e.note)}</span>` : ""}</span></span></li>`;
    });
    return `<section class="panel tight" aria-labelledby="list-${i}"><h2 class="h2 mid" id="list-${i}">${esc(list.title)}</h2>${list.text ? `<div class="prose" style="margin-top:10px;font-size:16px">${r.block(list.text)}</div>` : ""}<ul class="stack">${entries.join("")}</ul></section>`;
  });
  const listsHtml = lists.length ? `<div class="grid two" style="margin-top:64px">${lists.join("")}</div>` : "";

  const related = (page.related ?? []).map((k) => {
    const href = m.url.tag(k);
    const label = m.tags.get(k)?.name ?? k;
    return `<li>${href ? `<a class="pill soft" href="${esc(href)}">${esc(label)}</a>` : `<span class="pill soft">${esc(label)}</span>`}</li>`;
  });
  const relatedHtml = related.length ? `<section class="section" aria-labelledby="related"><h2 class="h2 small" id="related">Related tags</h2><ul class="plain-list" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px">${related.join("")}</ul></section>` : "";

  const body = `<div class="wrap page">${crumbs([{ text: "Item tags", href: m.url.index("tags") }, { text: name }])}${head(r, { tile: `<span class="tile line" aria-hidden="true">${ICON.tag}</span>`, eyebrow: tag?.label ?? "Item tag", name, links })}${top}${tiles}${sectionsHtml(r, page.sections)}${table}${listsHtml}${relatedHtml}${aboutBox(r, links)}</div>`;
  const description = r.excerpt(page.summary ?? tag?.text ?? `Every item with the ${name} tag in ${m.name}, and what it does.`, 160);
  return gamePage(r, { title: `${name} (item tag)`, description, path: m.url.tag(key), body, current: "tags", type: "article" });
}

// ---------------------------------------------------------------- tiers

export function tierStarter(id, name) {
  return `# The words for the ${name} tier. CONTRIBUTING.md lists the marks you can use.
tier: ${id}
intro: |

howToGet: |

`;
}

function shinyBonusFor(m, id, items) {
  const own = m.tiers.get(id)?.shinyBonus;
  if (own) return own;
  for (const it of items) {
    const shiny = it.shiny !== null && it.shiny !== undefined ? m.items.get(it.shiny) : null;
    const bonus = shiny ? m.tiers.get(shiny.tier)?.shinyBonus : null;
    if (bonus) return bonus;
  }
  return null;
}

function relatedTierIds(m, id, items) {
  const ids = new Set();
  for (const it of items) {
    const other = it.shiny !== null && it.shiny !== undefined ? m.items.get(it.shiny) : it.shinyOf !== null && it.shinyOf !== undefined ? m.items.get(it.shinyOf) : null;
    if (other && other.tier !== id) ids.add(other.tier);
  }
  return [...ids];
}

export function renderTier(r, id) {
  const m = r.m;
  const tier = m.tiers.get(id) ?? null;
  const pageFile = m.tierPages.get(id) ?? null;
  const page = pageFile?.data ?? {};
  const name = m.tierName(id);
  const links = editLinks(r, { file: pageFile?.file, starter: tierStarter(id, name), folder: `games/${m.game}/pages/tiers`, name: `${id}.yml` });
  const items = sortItems(m, [...m.items.values()].filter((i) => i.tier === id));

  const typeCounts = new Map();
  for (const it of items) typeCounts.set(it.type, (typeCounts.get(it.type) ?? 0) + 1);
  const topTypes = [...typeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const lives = items.filter((i) => i.rolls).map((i) => i.rolls.fromLife);
  const bonus = shinyBonusFor(m, id, items);
  const tiles = m.has.items ? stats([
    { label: "Items", value: fmtNumber(items.length) },
    topTypes.length > 1 ? { label: topTypes.map(([t]) => pluralType(t).toLowerCase()).join(" · ").replace(/^./, (c) => c.toUpperCase()), value: topTypes.map(([, n]) => fmtNumber(n)).join(" · ") } : null,
    lives.length ? { label: "Start rolling at", value: Math.min(...lives) === Math.max(...lives) ? `Life ${fmtNumber(lives[0])}` : `Life ${fmtNumber(Math.min(...lives))}–${fmtNumber(Math.max(...lives))}` } : null,
    bonus ? { label: "Shiny bonus", value: `×${bonus}` } : null,
  ]) : "";

  const columns = ["item", "type", "value", "limit", ...(lives.length ? ["life"] : []), "tags"];
  const table = items.length
    ? `<section class="section" aria-labelledby="tier-items"><div class="letter-head"><div><h2 class="h2" id="tier-items">${lives.length ? "Items, in the order they unlock" : "Items in this tier"}</h2><p class="sub">This table is built from the game, so it is always current.</p></div>${typeFilter(items, "tier-table")}</div>${itemsTable(r, items, { id: "tier-table", columns, filter: true, limit: 20, width: "w780", caption: `${name} items` })}</section>`
    : "";

  const relatedIds = page.related ?? relatedTierIds(m, id, items);
  const relatedCards = relatedIds.filter((t) => m.url.tier(t)).map((t) => {
    const count = [...m.items.values()].filter((i) => i.tier === t).length;
    return `<li><a class="row-link lift" href="${esc(m.url.tier(t))}" style="background:var(--panel);border-color:var(--line)"><span class="tile" style="width:40px;height:40px;border-radius:11px;--g:${esc(m.tierGradient(t))}"></span><span><span class="name">${esc(m.tierName(t))}</span>${m.has.items ? `<span class="meta">${esc(fmtNumber(count))} item${count === 1 ? "" : "s"}</span>` : ""}</span></a></li>`;
  });

  const writingParts = [];
  const used = new Set(["tier-items"]);
  if (page.howToGet) writingParts.push(`<section class="section" aria-labelledby="how-to-get"><h2 class="h2" id="how-to-get">How to get</h2><div class="prose" style="margin-top:14px">${r.block(page.howToGet)}</div></section>`);
  writingParts.push(sectionsHtml(r, page.sections, used));
  const writing = writingParts.join("");
  const lower = writing || relatedCards.length
    ? `<div style="display:flex;flex-wrap:wrap;gap:40px;margin-top:72px"><div style="flex:999 1 520px;min-width:0">${writing}</div>${relatedCards.length ? `<aside aria-labelledby="related-tiers" style="flex:1 1 300px;min-width:0"><h2 class="h2 small" id="related-tiers">Related tiers</h2><ul class="stack" style="margin-top:16px">${relatedCards.join("")}</ul></aside>` : ""}</div>`
    : "";

  const body = `<div class="wrap page">${crumbs([{ text: "Items", href: m.url.index("items") }, { text: "Tiers", href: m.url.index("tiers") }, { text: name }])}${head(r, { tile: `<span class="tile" aria-hidden="true" style="--g:${esc(m.tierGradient(id))}"></span>`, eyebrow: "Tier", name, links })}${page.intro ? `<div class="prose lead" style="margin-top:22px">${r.block(page.intro)}</div>` : ""}${tiles}${table}${lower}${aboutBox(r, links)}</div>`;
  const description = r.excerpt(page.intro ?? `Every ${name} item in ${m.name}${items.length ? `: ${items.length} in all` : ""}.`, 160);
  return gamePage(r, { title: `${name} tier`, description, path: m.url.tier(id), body, current: "items", type: "article" });
}

// ---------------------------------------------------------------- boxes

export function boxStarter(id, name) {
  return `# The words for the ${name}. CONTRIBUTING.md lists the marks you can use.
box: ${id}
intro: |

`;
}

export function renderBox(r, id) {
  const m = r.m;
  const box = m.boxes.get(id) ?? null;
  const pageFile = m.boxPages.get(id) ?? null;
  const page = pageFile?.data ?? {};
  const name = box?.name ?? pageFile?.slug ?? id;
  const slug = m.boxSlug.get(id);
  const links = editLinks(r, { file: pageFile?.file, starter: boxStarter(id, name), folder: `games/${m.game}/pages/boxes`, name: `${slug}.yml` });

  const contents = (box?.contents ?? []).filter((c) => m.items.has(c.item));
  const top = Math.max(0, ...contents.map((c) => (typeof c.chance === "number" ? c.chance : 0)));
  const order = new Map(sortItems(m, contents.map((c) => m.items.get(c.item))).map((it, i) => [it.id, i]));
  const rows = contents
    .map((c) => ({ item: m.items.get(c.item), text: c.text ?? "", chance: c.chance, bar: top > 0 && typeof c.chance === "number" ? Math.max(4, Math.round((c.chance / top) * 100)) : 0 }))
    .sort((a, b) => (b.chance ?? 0) - (a.chance ?? 0) || order.get(a.item.id) - order.get(b.item.id));

  const ev = box?.event ? m.findEvent(box.event) : null;
  const tiles = box ? stats([
    { label: "Items inside", value: fmtNumber(rows.length) },
    box.price ? { label: "Price", value: priceText(box.price) } : null,
    ev ? { label: "Event", html: `<a href="${esc(m.url.event(ev.slug))}" style="color:#fff">${esc(ev.page?.data.title ?? ev.data?.name ?? ev.slug)}</a>`, value: "event" } : null,
  ]) : "";

  const how = [];
  if (box?.sources.length) how.push(`<div class="prose"><ul>${box.sources.map((s) => `<li>${r.flat(s)}</li>`).join("")}</ul></div>`);
  if (page.howToGet) how.push(`<div class="prose" style="margin-top:14px">${r.block(page.howToGet)}</div>`);
  const howHtml = how.length ? `<section class="section" aria-labelledby="how-to-get"><h2 class="h2" id="how-to-get">How to get</h2><div style="margin-top:14px">${how.join("")}</div></section>` : "";

  const table = rows.length
    ? `<section class="section" aria-labelledby="contents"><h2 class="h2" id="contents">What's inside</h2><p class="sub">Most likely first. Box contents change with the seasons; this is what the game holds right now.</p>${itemsTable(r, rows, { id: "box-table", columns: ["item", "tier", "type", "value", "chance"], width: "w700", caption: `${name} contents` })}</section>`
    : "";

  const tile = box ? boxRing(r, box, "r-lg") : `<span class="tile line" aria-hidden="true">${ICON.box}</span>`;
  const body = `<div class="wrap page">${crumbs([{ text: "Boxes", href: m.url.index("boxes") }, { text: name }])}${head(r, { tile, eyebrow: "Box", name, links })}${page.intro ? `<div class="prose lead" style="margin-top:22px">${r.block(page.intro)}</div>` : ""}${tiles}${howHtml}${table}${sectionsHtml(r, page.sections, new Set(["how-to-get", "contents"]))}${aboutBox(r, links)}</div>`;
  const description = r.excerpt(page.intro ?? `What the ${name} holds in ${m.name}, with the chance of each item.`, 160);
  const icon = box?.icon !== null && box?.icon !== undefined && r.icons.has(String(box.icon)) ? `${m.base}icons/${box.icon}.png` : undefined;
  return gamePage(r, { title: name, description, path: m.url.box(id), image: icon, body, current: "items", type: "article" });
}

export { rowCard };
