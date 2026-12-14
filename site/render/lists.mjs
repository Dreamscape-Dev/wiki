// Index pages: items, item tags, tiers, boxes, guides, events and updates.
import { esc, fmtDate, fmtNumber } from "../lib/util.mjs";
import { eventDates, eventStatus, eventTitle, guideCard, updateSummary, updateTitle } from "./docs.mjs";
import { gamePage } from "./layout.mjs";
import { boxRing, crumbs, eventItems, guideColor, pluralType, sortItems } from "./kit.mjs";
import { priceText } from "./item.mjs";

function intro(eyebrow, title, lede) {
  return `<div style="margin-top:22px;max-width:820px"><p class="eyebrow">${esc(eyebrow)}</p><h1 class="title" style="margin-top:10px">${esc(title)}</h1>${lede ? `<p class="lede">${esc(lede)}</p>` : ""}</div>`;
}

function emptyNote(text) {
  return `<p class="empty-note" style="margin-top:36px">${esc(text)}</p>`;
}

// ---------------------------------------------------------------- items

export function renderItemsIndex(r) {
  const m = r.m;
  const items = sortItems(m, [...m.items.values()]);
  const tierOptions = [...m.tiers.values()].filter((t) => items.some((i) => i.tier === t.id));
  const types = [...new Set(items.map((i) => i.type).filter(Boolean))].sort();
  const rows = items.map((it) => {
    const norm = it.name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return `<tr data-tier="${esc(m.tierSlug.get(it.tier) ?? "")}" data-type="${esc(it.type ?? "")}" data-name="${esc(norm)}"><th scope="row"><a class="cell" href="${esc(m.url.item(it.id))}">${r.itemIcon(it, "r-sm")}<span>${esc(it.name)}</span></a></th><td class="soft">${esc(m.tierName(it.tier))}</td><td class="soft">${esc(it.type ?? "")}</td>${it.value?.text ? `<td class="num">${esc(it.value.text)}</td>` : '<td class="r none">–</td>'}${it.rolls ? `<td class="r">${esc(fmtNumber(it.rolls.fromLife))}</td>` : '<td class="r none">–</td>'}</tr>`;
  }).join("");
  const filters = `<form class="filters" data-items-filter role="search" aria-label="Filter items" onsubmit="return false">
<label class="field"><span>Name</span><input type="search" name="q" placeholder="Filter by name" autocomplete="off"></label>
<label class="field"><span>Tier</span><select name="tier"><option value="">Every tier</option>${tierOptions.map((t) => `<option value="${esc(m.tierSlug.get(t.id))}">${esc(t.name)}</option>`).join("")}</select></label>
<label class="field"><span>Type</span><select name="type"><option value="">Every type</option>${types.map((t) => `<option value="${esc(t)}">${esc(pluralType(t))}</option>`).join("")}</select></label>
</form><p class="count" data-items-count aria-live="polite">${esc(fmtNumber(items.length))} items</p>`;
  const table = items.length
    ? `${filters}<div class="tbl"><table class="t w700" id="all-items"><caption class="sr-only">Every item</caption><thead><tr><th scope="col">Item</th><th scope="col">Tier</th><th scope="col">Type</th><th scope="col" class="r">Value</th><th scope="col" class="r">From life</th></tr></thead><tbody>${rows}</tbody></table></div><p class="empty-note" data-items-none hidden style="margin-top:16px">No item matches. Try another name, tier or type.</p>`
    : emptyNote("The item list appears once the game's data is published.");
  const body = `<div class="wrap page">${crumbs([{ text: m.name, href: m.url.home }, { text: "Items" }])}${intro("Items", "Every item", items.length ? `All ${fmtNumber(items.length)} items in ${m.name}. Filter by tier and type, or type part of a name.` : "")}<p style="margin:18px 0 0"><a class="arrow" href="${esc(m.url.index("tiers"))}">Browse by tier</a></p>${table}</div>`;
  return gamePage(r, { title: "Items", description: `Every item in ${m.name}${items.length ? `, all ${items.length} of them,` : ""} with its tier, type and value.`, path: m.url.index("items"), body, current: "items" });
}

// ---------------------------------------------------------------- tags

export function renderTagsIndex(r) {
  const m = r.m;
  const keys = [...m.tagKeys].sort((a, b) => (m.tags.get(a)?.name ?? a).localeCompare(m.tags.get(b)?.name ?? b));
  const counts = new Map();
  for (const it of m.items.values()) for (const k of new Set(it.effects.map((e) => e.tag))) counts.set(k, (counts.get(k) ?? 0) + 1);
  const rows = keys.map((k) => {
    const tag = m.tags.get(k);
    const page = m.tagPages.get(k)?.data;
    const text = page?.summary ?? tag?.text ?? "";
    return `<tr><th scope="row"><a class="cell" href="${esc(m.url.tag(k))}"><span>${esc(tag?.name ?? k)}</span></a></th><td class="soft">${esc(text ? r.excerpt(text, 140) : tag?.label ?? "")}</td>${m.has.items ? `<td class="num">${esc(fmtNumber(counts.get(k) ?? 0))}</td>` : ""}</tr>`;
  }).join("");
  const table = keys.length
    ? `<div class="tbl" style="margin-top:36px"><table class="t w620"><caption class="sr-only">Item tags</caption><thead><tr><th scope="col" style="width:26%">Item tag</th><th scope="col">What it does</th>${m.has.items ? '<th scope="col" class="r">Items</th>' : ""}</tr></thead><tbody>${rows}</tbody></table></div>`
    : emptyNote("Item tags appear once the game's data is published.");
  const body = `<div class="wrap page">${crumbs([{ text: m.name, href: m.url.home }, { text: "Item tags" }])}${intro("Item tags", "Item tags", keys.length ? `${fmtNumber(keys.length)} special tags give items their effects. Each has a page with every item that has it.` : "")}${table}</div>`;
  return gamePage(r, { title: "Item tags", description: `Every item tag in ${m.name}: what it does and which items have it.`, path: m.url.index("tags"), body, current: "tags" });
}

// ---------------------------------------------------------------- tiers

export function renderTiersIndex(r) {
  const m = r.m;
  const ids = m.tierIds.slice().sort((a, b) => (m.tiers.get(a)?.order ?? 1e6) - (m.tiers.get(b)?.order ?? 1e6) || a - b);
  const cards = ids.map((id) => {
    const count = [...m.items.values()].filter((i) => i.tier === id).length;
    return `<li><a class="row-link lift" href="${esc(m.url.tier(id))}" style="background:var(--panel);border-color:var(--line);padding:14px"><span class="tile" style="width:48px;height:48px;border-radius:13px;--g:${esc(m.tierGradient(id))}"></span><span><span class="name">${esc(m.tierName(id))}</span>${m.has.items ? `<span class="meta">${esc(fmtNumber(count))} item${count === 1 ? "" : "s"}</span>` : ""}</span></a></li>`;
  }).join("");
  const body = `<div class="wrap page">${crumbs([{ text: "Items", href: m.url.index("items") }, { text: "Tiers" }])}${intro("Tiers", "Tiers", ids.length ? `Every item has a tier, shown by the color around its picture. ${m.name} has ${fmtNumber(ids.length)}.` : "")}${ids.length ? `<ul class="grid fill plain-list" style="margin-top:36px">${cards}</ul>` : emptyNote("Tiers appear once the game's data is published.")}</div>`;
  return gamePage(r, { title: "Tiers", description: `Every item tier in ${m.name}, in the game's order.`, path: m.url.index("tiers"), body, current: "items" });
}

// ---------------------------------------------------------------- boxes

export function renderBoxesIndex(r) {
  const m = r.m;
  const ids = m.boxIds.slice().sort((a, b) => (m.boxes.get(a)?.name ?? a).localeCompare(m.boxes.get(b)?.name ?? b));
  const cards = ids.map((id) => {
    const box = m.boxes.get(id);
    const name = box?.name ?? m.boxPages.get(id)?.slug ?? id;
    const meta = box ? [`${fmtNumber(box.contents.length)} item${box.contents.length === 1 ? "" : "s"} inside`, box.price ? priceText(box.price) : ""].filter(Boolean).join(" · ") : "";
    return `<li><a class="row-link lift" href="${esc(m.url.box(id))}" style="background:var(--panel);border-color:var(--line);padding:14px">${boxRing(r, box ?? { name }, "r-md")}<span><span class="name">${esc(name)}</span>${meta ? `<span class="meta">${esc(meta)}</span>` : ""}</span></a></li>`;
  }).join("");
  const body = `<div class="wrap page">${crumbs([{ text: m.name, href: m.url.home }, { text: "Boxes" }])}${intro("Boxes", "Boxes", ids.length ? "What each box holds right now, with the chance of every item." : "")}${ids.length ? `<ul class="grid fill plain-list" style="margin-top:36px">${cards}</ul>` : emptyNote("Boxes appear once the game's data is published.")}</div>`;
  return gamePage(r, { title: "Boxes", description: `Every box in ${m.name} and what it holds.`, path: m.url.index("boxes"), body, current: "items" });
}

// ---------------------------------------------------------------- guides

export const CATEGORIES = ["Basics", "Items", "Progression", "Systems", "Events"];

export function renderGuidesIndex(r) {
  const m = r.m;
  const groups = CATEGORIES.map((cat) => {
    const slugs = [...m.guides.entries()]
      .filter(([, g]) => g.data.category === cat)
      .sort((a, b) => (a[1].data.order ?? 1e6) - (b[1].data.order ?? 1e6) || String(a[1].data.title).localeCompare(String(b[1].data.title)))
      .map(([slug]) => slug);
    if (!slugs.length) return "";
    const id = cat.toLowerCase();
    return `<section class="section" aria-labelledby="${id}"><h2 class="h2" id="${id}" style="color:#fff"><span class="cat" style="display:block;margin-bottom:6px;color:${guideColor(cat)}">${fmtNumber(slugs.length)} guide${slugs.length === 1 ? "" : "s"}</span>${esc(cat)}</h2><div class="grid" style="margin-top:18px;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr))">${slugs.map((s) => guideCard(r, s)).join("")}</div></section>`;
  }).join("");
  const body = `<div class="wrap page">${crumbs([{ text: m.name, href: m.url.home }, { text: "Guides" }])}${intro("Guides", "Guides", "Written by players, from your first base to ascending.")}<div style="margin-top:20px">${groups || emptyNote("No guides yet. Write the first one: see How editing works.")}</div></div>`;
  return gamePage(r, { title: "Guides", description: `Guides to ${m.name}, written by players.`, path: m.url.index("guides"), body, current: "guides" });
}

// ---------------------------------------------------------------- events

function eventCard(r, ev) {
  const m = r.m;
  const st = eventStatus(ev);
  const { start, end } = eventDates(ev);
  const dates = start ? (end ? `${fmtDate(start)} – ${fmtDate(end)}` : `From ${fmtDate(start)}`) : "";
  const items = eventItems(m, ev);
  const summary = ev.page?.data.summary ? r.excerpt(ev.page.data.summary, 140) : "";
  return `<a class="card lift" href="${esc(m.url.event(ev.slug))}" style="padding:24px">${st.text ? `<span class="cat"><span class="status ${st.key === "on" ? "on" : st.key === "soon" ? "soon" : ""}" data-event-status data-start="${esc(start ?? "")}" data-end="${esc(end ?? "")}" data-active="${ev.data?.active ? "1" : ""}">${esc(st.text)}</span></span>` : ""}<span class="card-title">${esc(eventTitle(ev))}</span>${dates ? `<span class="card-text">${esc(dates)}${items.length ? ` · ${fmtNumber(items.length)} items` : ""}</span>` : ""}${summary ? `<span class="card-text">${esc(summary)}</span>` : ""}</a>`;
}

export function renderEventsIndex(r) {
  const m = r.m;
  const all = [...m.events.values()];
  const startOf = (ev) => eventDates(ev).start ?? "";
  const current = all.filter((ev) => ["on", "soon"].includes(eventStatus(ev).key)).sort((a, b) => startOf(b).localeCompare(startOf(a)));
  const past = all.filter((ev) => !current.includes(ev)).sort((a, b) => startOf(b).localeCompare(startOf(a)));
  const grid = (list) => `<div class="grid" style="margin-top:18px;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))">${list.map((ev) => eventCard(r, ev)).join("")}</div>`;
  const body = `<div class="wrap page">${crumbs([{ text: m.name, href: m.url.home }, { text: "Events" }])}${intro("Events", "Events", "Seasonal events, with their currencies, items and how each part works.")}${current.length ? `<section class="section" aria-labelledby="now"><h2 class="h2" id="now">On now</h2>${grid(current)}</section>` : ""}${past.length ? `<section class="section" aria-labelledby="past"><h2 class="h2" id="past">Past events</h2>${grid(past)}</section>` : ""}${!all.length ? emptyNote("No events yet.") : ""}</div>`;
  return gamePage(r, { title: "Events", description: `${m.name}'s seasonal events, current first.`, path: m.url.index("events"), body, current: "events" });
}

// ---------------------------------------------------------------- updates

export function renderUpdatesIndex(r) {
  const m = r.m;
  const list = [...m.updates.values()].sort((a, b) => String(b.data?.date ?? "").localeCompare(String(a.data?.date ?? "")));
  const rows = list.map((u) => {
    const summary = r.excerpt(updateSummary(u), 200);
    const items = u.data?.items?.length ?? 0;
    return `<li><a class="row-link lift" href="${esc(m.url.update(u.slug))}" style="background:var(--panel);border-color:var(--line);padding:18px 20px"><span><span class="cat" style="display:block;color:var(--salmon)">${esc(u.data?.date ? fmtDate(u.data.date) : "Update")}</span><span class="name" style="font-family:var(--display);font-size:22px;font-weight:700;margin-top:4px">${esc(updateTitle(u))}</span>${summary || items ? `<span class="meta" style="margin-top:4px">${esc([summary, items ? `${fmtNumber(items)} new item${items === 1 ? "" : "s"}` : ""].filter(Boolean).join(" "))}</span>` : ""}</span></a></li>`;
  }).join("");
  const body = `<div class="wrap page">${crumbs([{ text: m.name, href: m.url.home }, { text: "Updates" }])}${intro("Updates", "Updates", "The game's changelog, newest first, with players' notes on each update.")}${list.length ? `<ul class="stack" style="margin-top:36px">${rows}</ul>` : emptyNote("Updates appear once the game's data is published.")}</div>`;
  return gamePage(r, { title: "Updates", description: `Every ${m.name} update, newest first.`, path: m.url.index("updates"), body, current: "updates" });
}
