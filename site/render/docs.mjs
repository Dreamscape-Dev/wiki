// Guides, events (with their in-depth pages) and updates: writing-first pages.
import { esc, fmtDate, fmtNumber, joinWords, parseDate } from "../lib/util.mjs";
import { gamePage } from "./layout.mjs";
import {
  aboutBox, crumbs, editLinks, editPill, eventItems, guideColor, ICON, itemMeta, rowCard,
  sectionHtml, sectionId, sortItems, stats, toc,
} from "./kit.mjs";

function intro(r, text, size = 20) {
  return text ? `<div class="prose" style="margin-top:22px;font-size:${size}px;line-height:1.55">${r.block(text)}</div>` : "";
}

function sectionsWithToc(r, sections, used) {
  const entries = [];
  const html = (sections ?? []).map((s) => {
    const id = sectionId(s.title, used);
    entries.push({ id, title: s.title });
    return sectionHtml(r, s, id);
  });
  return { entries, html: html.join("") };
}

function editPillBlock(links, label) {
  return `<a class="pill" href="${esc(links.edit)}" rel="nofollow">${ICON.pencil}${esc(links.exists ? label : "Write this page")}</a>`;
}

function guideCard(r, slug) {
  const g = r.m.guides.get(slug);
  if (!g) return "";
  const d = g.data;
  return `<a class="card lift" href="${esc(r.m.url.guide(slug))}" style="padding:24px"><span class="cat" style="color:${guideColor(d.category)}">${esc(d.category)}</span><span class="card-title">${esc(d.title)}</span>${d.intro ? `<span class="card-text">${esc(r.excerpt(d.intro, 120))}</span>` : ""}</a>`;
}

export { guideCard };

// ---------------------------------------------------------------- guides

export function renderGuide(r, slug) {
  const m = r.m;
  const f = m.guides.get(slug);
  const d = f.data;
  const links = editLinks(r, { file: f.file });
  const used = new Set(["main", "related"]);
  const { entries, html } = sectionsWithToc(r, d.sections, used);
  const related = (d.related ?? []).filter((s) => m.guides.has(s));
  const relatedHtml = related.length
    ? `<section class="section" aria-labelledby="related"><h2 class="h2 small" id="related">Read next</h2><div class="grid" style="margin-top:16px;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))">${related.map((s) => guideCard(r, s)).join("")}</div></section>`
    : "";
  const color = guideColor(d.category);
  const body = `<div class="wrap page">${crumbs([{ text: "Guides", href: m.url.index("guides") }, { text: d.category, href: `${m.url.index("guides")}#${String(d.category).toLowerCase()}` }, { text: d.title }])}
<div style="margin-top:22px;max-width:820px"><p class="eyebrow" style="color:${color}">Guide · ${esc(d.category)}</p><h1 class="title${d.title.length > 26 ? " long" : ""}" style="margin-top:10px">${esc(d.title)}</h1>${intro(r, d.intro)}</div>
<div class="cols"><div class="side">${toc(entries, "On this page", editPillBlock(links, "Edit this guide"))}</div><article class="main">${html || '<p class="empty-note">This guide has no sections yet.</p>'}${relatedHtml}${aboutBox(r, links)}</article></div></div>`;
  return gamePage(r, { title: d.title, description: r.excerpt(d.intro ?? `${d.title}: a ${m.name} guide.`, 160), path: m.url.guide(slug), body, current: "guides", type: "article" });
}

// ---------------------------------------------------------------- events

export function eventDates(ev) {
  const start = ev.data?.start ?? ev.page?.data.dates?.start ?? null;
  const end = ev.data?.end ?? ev.page?.data.dates?.end ?? null;
  return { start, end };
}

/** Running, starting soon or over, as of `now`. The page refreshes this in the browser. */
export function eventStatus(ev, now = new Date()) {
  const { start, end } = eventDates(ev);
  const s = parseDate(start);
  const e = parseDate(end);
  const endOfDay = e ? new Date(e.getTime() + 86400000) : null;
  if (s && now < s) return { key: "soon", text: `Starts ${fmtDate(start)}` };
  if (endOfDay && now >= endOfDay) return { key: "off", text: `Ended ${fmtDate(end)}` };
  if (s && endOfDay) return { key: "on", text: `Running until ${fmtDate(end)}` };
  if (s) return ev.data?.active === false ? { key: "off", text: `Started ${fmtDate(start)}` } : { key: "on", text: `Running since ${fmtDate(start)}` };
  if (ev.data?.active) return { key: "on", text: "Running" };
  if (ev.data && ev.data.active === false) return { key: "off", text: "Over" };
  return { key: "unknown", text: "" };
}

function statusHtml(ev) {
  const st = eventStatus(ev);
  const { start, end } = eventDates(ev);
  if (!st.text) return "";
  return `<span class="status ${st.key === "on" ? "on" : st.key === "soon" ? "soon" : ""}" data-event-status data-start="${esc(start ?? "")}" data-end="${esc(end ?? "")}" data-active="${ev.data?.active ? "1" : ""}">${esc(st.text)}</span>`;
}

export function eventTitle(ev) {
  return ev.page?.data.title ?? ev.data?.name ?? ev.slug;
}

function featuredItems(r, items) {
  if (!items.length) return "";
  return `<ul class="featured" aria-label="Featured items">${items.slice(0, 3).map((it) => `<li><a class="lift" href="${esc(r.m.url.item(it.id))}">${r.itemIcon(it, "r-sq", { lazy: false })}<span class="name">${esc(it.name)}</span></a></li>`).join("")}</ul>`;
}

export function eventStarter(ev) {
  return `# The words for ${eventTitle(ev)}. CONTRIBUTING.md lists the marks you can use.
title: ${eventTitle(ev)}
event: ${ev.data?.id ?? ev.slug}
summary: |

`;
}

export function renderEvent(r, slug) {
  const m = r.m;
  const ev = m.events.get(slug);
  const page = ev.page?.data ?? {};
  const title = eventTitle(ev);
  const links = editLinks(r, { file: ev.page?.file, starter: eventStarter(ev), folder: `games/${m.game}/pages/events`, name: `${slug}.yml` });
  const items = sortItems(m, eventItems(m, ev));
  const { start, end } = eventDates(ev);
  const st = eventStatus(ev);

  const currencies = page.currencies?.length
    ? page.currencies
    : (ev.data?.currencies ?? []).map((name) => ({ name }));
  const tiles = stats([
    start ? { label: "Dates", value: end ? `${fmtDate(start)} – ${fmtDate(end)}` : `From ${fmtDate(start)}` } : null,
    currencies.length ? { label: currencies.length === 1 ? "Currency" : "Currencies", value: joinWords(currencies.map((c) => c.name)) } : null,
    items.length ? { label: "Event items", value: fmtNumber(items.length) } : null,
  ]);

  const used = new Set(["currencies", "pages", "event-items"]);
  const tocEntries = [];
  const currencyHtml = currencies.some((c) => c.text)
    ? (tocEntries.push({ id: "currencies", title: currencies.length === 1 ? "Currency" : "Currencies" }),
      `<section class="section" aria-labelledby="currencies"><h2 class="h2" id="currencies">${currencies.length === 1 ? "Currency" : "Currencies"}</h2><div class="grid" style="margin-top:18px;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:14px">${currencies.map((c) => `<div class="card"><p class="cat" style="margin:0;color:var(--salmon)">${esc(c.name)}</p>${c.text ? `<div class="prose" style="margin-top:10px;font-size:16px">${r.block(c.text)}</div>` : ""}</div>`).join("")}</div></section>`)
    : "";
  const { entries, html } = sectionsWithToc(r, page.sections, used);
  tocEntries.push(...entries);
  const pagesHtml = ev.pages.length
    ? (tocEntries.push({ id: "pages", title: "In depth" }),
      `<section class="section" aria-labelledby="pages"><h2 class="h2" id="pages">In depth</h2><div class="grid" style="margin-top:18px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))">${ev.pages.map((p) => `<a class="card lift" href="${esc(m.url.eventPage(slug, p.slug))}"><span class="card-title">${esc(p.page.data.title)}</span>${p.page.data.intro ? `<span class="card-text">${esc(r.excerpt(p.page.data.intro, 120))}</span>` : ""}</a>`).join("")}</div></section>`)
    : "";
  const itemsHtml = items.length
    ? (tocEntries.push({ id: "event-items", title: "Event items" }),
      `<section class="section" aria-labelledby="event-items"><h2 class="h2" id="event-items">Event items</h2><p class="sub">From the game data, so the list is always current.</p><ul class="grid fill" style="list-style:none;margin:18px 0 0;padding:0">${items.map((it) => rowCard(r, it, esc(itemMeta(r, it)), "r-52")).join("")}</ul></section>`)
    : "";

  const hero = `<section class="hero-panel" aria-labelledby="title"><div class="in"><div><p class="eyebrow split"><span>Event</span>${st.text ? statusHtml(ev) : ""}</p><h1 class="title${title.length > 26 ? " long" : ""}" id="title">${esc(title)}</h1>${page.summary ? `<div class="prose lead" style="margin-top:20px;max-width:560px">${r.block(page.summary)}</div>` : ""}<div style="margin-top:24px">${editPill(links)}</div></div>${featuredItems(r, items)}</div></section>`;
  const body = `<div class="wrap page">${crumbs([{ text: "Events", href: m.url.index("events") }, { text: title }])}${hero}${tiles}<div class="cols" style="margin-top:48px"><div class="side">${toc(tocEntries, "On this page")}</div><article class="main">${currencyHtml}${html}${pagesHtml}${itemsHtml}${aboutBox(r, links)}</article></div></div>`;
  const description = r.excerpt(page.summary ?? `${title} in ${m.name}${start ? `, ${end ? `${fmtDate(start)} to ${fmtDate(end)}` : `from ${fmtDate(start)}`}` : ""}.`, 160);
  return gamePage(r, { title, description, path: m.url.event(slug), body, current: "events", type: "article" });
}

export function renderEventPage(r, key) {
  const m = r.m;
  const entry = m.eventPages.get(key);
  const ev = entry.event;
  const d = entry.page.data;
  const links = editLinks(r, { file: entry.page.file });
  const used = new Set(["related", "more"]);
  const { entries, html } = sectionsWithToc(r, d.sections, used);
  const related = (d.related ?? []).map((s) => {
    const sib = m.eventPages.get(`${ev.slug}/${s}`);
    if (sib) return `<a class="card lift" href="${esc(m.url.eventPage(ev.slug, s))}"><span class="cat" style="color:var(--salmon)">${esc(eventTitle(ev))}</span><span class="card-title">${esc(sib.page.data.title)}</span></a>`;
    return m.guides.has(s) ? guideCard(r, s) : "";
  }).filter(Boolean);
  const siblings = ev.pages.filter((p) => p.slug !== entry.slug && !(d.related ?? []).includes(p.slug));
  const relatedHtml = related.length ? `<section class="section" aria-labelledby="related"><h2 class="h2 small" id="related">Read next</h2><div class="grid" style="margin-top:16px;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))">${related.join("")}</div></section>` : "";
  const moreHtml = siblings.length ? `<section class="section" aria-labelledby="more"><h2 class="h2 small" id="more">More from ${esc(eventTitle(ev))}</h2><ul class="stack">${siblings.map((p) => `<li><a class="row-link lift" href="${esc(m.url.eventPage(ev.slug, p.slug))}"><span><span class="name">${esc(p.page.data.title)}</span>${p.page.data.intro ? `<span class="meta">${esc(r.excerpt(p.page.data.intro, 110))}</span>` : ""}</span></a></li>`).join("")}</ul></section>` : "";
  const body = `<div class="wrap page">${crumbs([{ text: "Events", href: m.url.index("events") }, { text: eventTitle(ev), href: m.url.event(ev.slug) }, { text: d.title }])}
<div style="margin-top:22px;max-width:820px"><p class="eyebrow" style="color:var(--salmon)">${esc(eventTitle(ev))}</p><h1 class="title${d.title.length > 26 ? " long" : ""}" style="margin-top:10px">${esc(d.title)}</h1>${intro(r, d.intro)}</div>
<div class="cols"><div class="side">${toc(entries, "On this page", editPillBlock(links, "Edit this page"))}</div><article class="main">${html || '<p class="empty-note">This page has no sections yet.</p>'}${relatedHtml}${moreHtml}${aboutBox(r, links)}</article></div></div>`;
  return gamePage(r, { title: `${d.title} · ${eventTitle(ev)}`, description: r.excerpt(d.intro ?? `${d.title}, part of ${eventTitle(ev)} in ${m.name}.`, 160), path: m.url.eventPage(ev.slug, entry.slug), body, current: "events", type: "article" });
}

// ---------------------------------------------------------------- updates

/** A line about an update, as marked-up text: the game's own summary, else its section titles. */
export function updateSummary(u, { fromGame = true } = {}) {
  if (fromGame && u.data?.summary) return u.data.summary;
  const titles = (u.data?.sections ?? []).map((s) => s.title).filter(Boolean);
  if (!titles.length) return "";
  const shown = titles.slice(0, 4);
  return `${joinWords(titles.length > 4 ? [...shown, "more"] : shown)}.`;
}

export function updateTitle(u) {
  return u.data?.title ?? u.slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

function renderLines(r, lines) {
  const blocks = [];
  for (const line of lines) {
    const bullet = /^\s*-\s+(.*)$/.exec(line);
    if (bullet) {
      if (blocks.at(-1)?.ul) blocks.at(-1).ul.push(bullet[1]);
      else blocks.push({ ul: [bullet[1]] });
    } else if (String(line).trim()) {
      blocks.push({ p: line });
    }
  }
  return blocks.map((b) => (b.ul ? `<ul>${b.ul.map((l) => `<li>${r.inline(l)}</li>`).join("")}</ul>` : `<p>${r.inline(b.p)}</p>`)).join("");
}

export function updateStarter(u) {
  return `# Players' notes for the ${updateTitle(u)}. CONTRIBUTING.md lists the marks you can use.
update: ${u.slug}
notes: |

`;
}

export function renderUpdate(r, slug) {
  const m = r.m;
  const u = m.updates.get(slug);
  const page = u.page?.data ?? {};
  const title = updateTitle(u);
  const links = editLinks(r, { file: u.page?.file, starter: updateStarter(u), folder: `games/${m.game}/pages/updates`, name: `${slug}.yml` });
  const items = (u.data?.items ?? []).map((id) => m.items.get(id)).filter(Boolean);
  const date = u.data?.date;
  const used = new Set(["notes"]);
  const tocEntries = [];
  const grid = items.length
    ? `<ul class="grid fill" style="list-style:none;margin:18px 0 0;padding:0">${items.map((it) => rowCard(r, it, esc(itemMeta(r, it)), "r-52")).join("")}</ul>`
    : "";
  let gridPlaced = false;
  const changelog = (u.data?.sections ?? []).map((s) => {
    const id = sectionId(s.title, used);
    tocEntries.push({ id, title: s.title });
    const withGrid = grid && !gridPlaced && /^new items?$/i.test(String(s.title).trim());
    if (withGrid) gridPlaced = true;
    return `<section class="section" aria-labelledby="${esc(id)}"><h2 class="h2" id="${esc(id)}">${esc(s.title)}</h2><div class="prose" style="margin-top:14px">${renderLines(r, s.lines)}</div>${withGrid ? grid : ""}</section>`;
  }).join("");
  let itemsHtml = "";
  if (grid && !gridPlaced) {
    const gid = sectionId("New items", used);
    tocEntries.push({ id: gid, title: "New items" });
    itemsHtml = `<section class="section" aria-labelledby="${gid}"><h2 class="h2" id="${gid}">New items</h2>${grid}</section>`;
  }
  const notes = [];
  if (page.notes) notes.push(`<div class="prose" style="margin-top:14px">${r.block(page.notes)}</div>`);
  const extra = sectionsWithToc(r, page.sections, used);
  const notesHtml = page.notes || extra.html
    ? (tocEntries.push({ id: "notes", title: "Players' notes" }, ...extra.entries),
      `<section class="section" aria-labelledby="notes"><h2 class="h2" id="notes">Players' notes</h2>${notes.join("")}</section>${extra.html}`)
    : "";
  const lines = (u.data?.sections ?? []).reduce((n, s) => n + s.lines.filter((l) => String(l).trim()).length, 0);
  const tiles = stats([
    date ? { label: "Released", value: fmtDate(date) } : null,
    u.data ? { label: "New items", value: fmtNumber(items.length) } : null,
    u.data ? { label: "Changes listed", value: fmtNumber(lines) } : null,
  ]);
  const summary = r.excerpt(updateSummary(u, { fromGame: false }), 240);
  const hero = `<section class="hero-panel" aria-labelledby="title"><div class="in"><div><p class="eyebrow">Update${date ? ` · ${esc(fmtDate(date, { weekday: true }))}` : ""}</p><h1 class="title${title.length > 26 ? " long" : ""}" id="title">${esc(title)}</h1>${summary ? `<p class="lede" style="margin-top:20px;max-width:560px">${esc(summary)}</p>` : ""}<div style="margin-top:24px"><a class="pill" href="${esc(links.edit)}" rel="nofollow">${ICON.pencil}${links.exists ? "Edit the notes" : "Add notes to this page"}</a></div></div>${featuredItems(r, items)}</div></section>`;
  const body = `<div class="wrap page">${crumbs([{ text: "Updates", href: m.url.index("updates") }, { text: title }])}${hero}${tiles}<div class="cols" style="margin-top:48px"><div class="side">${toc(tocEntries, "In this update")}</div><article class="main">${changelog}${itemsHtml}${notesHtml}${!changelog && !notesHtml ? '<p class="empty-note">The notes for this update aren\'t here yet.</p>' : ""}${aboutBox(r, links, { what: "Players' notes for this update" })}</article></div></div>`;
  const description = r.excerpt(page.notes ?? (summary ? `${title}${date ? `, ${fmtDate(date)}` : ""}: ${summary}` : `${title} in ${m.name}.`), 160);
  return gamePage(r, { title, description, path: m.url.update(slug), body, current: "updates", type: "article" });
}
