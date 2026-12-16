// A game's front page: the search, newly added items, the browse links, a
// featured item, guides, and how to edit.
import { browseTarget } from "../lib/lint.mjs";
import { SITE } from "../lib/model.mjs";
import { esc, fmtNumber, fmtShortDate, fmtDate, joinWords } from "../lib/util.mjs";
import { guideCard, updateTitle } from "./docs.mjs";
import { gamePage, searchBox } from "./layout.mjs";
import { boxRing, chip, dotChip, itemGrid, valueText } from "./kit.mjs";

/** Colors a page file's YAML for display: keys, numbers and marks. */
export function highlightYaml(text) {
  return String(text)
    .split("\n")
    .map((line) => {
      const m = /^(\s*)([A-Za-z][\w]*)(:)(.*)$/.exec(line);
      const rest = m ? m[4] : line;
      const restHtml = esc(rest)
        .replace(/^(\s*)(\d+(?:\.\d+)?)(\s*)$/, '$1<span class="y-n">$2</span>$3')
        .replace(/(\*\*|\[\[[a-z]*:?|\]\]|&lt;\/?tier&gt;)/g, '<span class="y-m">$1</span>');
      return m ? `${m[1]}<span class="y-k">${esc(m[2])}</span>${m[3]}${restHtml}` : restHtml;
    })
    .join("\n");
}

function sectionHead(id, title, aside = "") {
  return `<div class="sec-head"><h2 class="h2" id="${esc(id)}">${esc(title)}</h2>${aside}</div>`;
}

/** One line under the search: how much the wiki covers and when the game last updated. */
function factsLine(r) {
  const m = r.m;
  const parts = [];
  if (m.has.items) parts.push(`<a href="${esc(m.url.index("items"))}">${fmtNumber(m.items.size)} items</a>`);
  if (m.has.tiers && m.tiers.size) parts.push(`<a href="${esc(m.url.index("tiers"))}">${fmtNumber(m.tiers.size)} tiers</a>`);
  if (m.has.tags) parts.push(`<a href="${esc(m.url.index("tags"))}">${fmtNumber(m.tags.size)} item tags</a>`);
  const newest = (m.data.updates ?? [])[0];
  if (newest?.date) parts.push(`Last game update ${esc(fmtShortDate(newest.date))}`);
  return parts.length ? `<p class="home-facts">${parts.join('<span aria-hidden="true"> · </span>')}</p>` : "";
}

/** Every item from the newest update that added any. */
function newlyAdded(r) {
  const m = r.m;
  const newest = (m.data.updates ?? []).find((u) => (u.items ?? []).some((id) => m.items.has(id)));
  if (!newest) return "";
  const items = newest.items.map((id) => m.items.get(id)).filter(Boolean);
  const u = m.updates.get(newest.slug);
  const title = u ? updateTitle(u) : newest.title;
  const when = newest.date ? ` on ${fmtDate(newest.date)}` : "";
  const notes = u ? ` <a href="${esc(m.url.update(u.slug))}">Read the update notes</a>` : "";
  const grid = itemGrid(r, items.map((item) => ({ item, sub: m.tierName(item.tier) })), { id: "new-items", label: "Newly added items", limit: 18 });
  return `<section class="home-sec" aria-labelledby="new-title">${sectionHead("new-title", "Newly added")}<p class="sec-sub">${fmtNumber(items.length)} ${items.length === 1 ? "item" : "items"} from the ${esc(title)}${esc(when)}.${notes}</p>${grid}</section>`;
}

function browseCards(r) {
  const m = r.m;
  const cards = (m.settings.browse ?? []).map((card) => {
    const href = browseTarget(m, card.to);
    if (!href) return "";
    let art = "";
    if (Number.isInteger(card.icon) && m.items.has(card.icon)) art = r.itemIcon(m.items.get(card.icon), "r-40");
    else if (typeof card.icon === "string" && card.icon.startsWith("box:") && m.boxes.has(card.icon.slice(4))) art = boxRing(r, m.boxes.get(card.icon.slice(4)), "r-40");
    return `<a class="card" href="${esc(href)}"><span class="card-top">${art}<span class="card-title">${esc(card.title)}</span></span><span class="card-text">${esc(card.text)}</span></a>`;
  }).filter(Boolean);
  if (!cards.length) return "";
  const intro = m.settings.browseIntro ? `<p class="sec-sub">${esc(m.settings.browseIntro)}</p>` : "";
  return `<section class="home-sec" aria-labelledby="browse-title">${sectionHead("browse-title", "Browse")}${intro}<div class="grid browse">${cards.join("")}</div></section>`;
}

function featuredItem(r) {
  const m = r.m;
  const id = m.home?.data.spotlight;
  const item = id !== undefined ? m.items.get(id) : null;
  if (!item) return "";
  const shiny = item.shiny !== null && item.shiny !== undefined ? m.items.get(item.shiny) : null;
  const chips = [
    dotChip(r, item.tier),
    chip(item.type ?? "", null),
    valueText(item) ? chip(valueText(item), null) : "",
    item.rolls ? chip(`From life ${fmtNumber(item.rolls.fromLife)}`, null) : "",
  ].join("");
  const effects = item.effects.length
    ? `<div class="fx-grid">${item.effects.map((e) => {
        const title = e.title || m.tags.get(e.tag)?.name || e.tag;
        return `<div class="fx-mini"><b class="fx-t">${esc(title)}</b><div class="prose">${r.block(e.text ?? "")}</div></div>`;
      }).join("")}</div>`
    : "";
  const shinyLink = shiny
    ? `<a class="shiny-link" href="${esc(m.url.item(shiny.id))}">${r.itemIcon(shiny, "r-40")}<span><small>Shiny version</small><strong>${esc(shiny.name)}</strong></span></a>`
    : "";
  const makers = item.creators.length ? `<p class="sec-sub">Made by ${esc(joinWords(item.creators))}</p>` : "";
  return `<section class="home-sec" aria-labelledby="spotlight-title">${sectionHead("spotlight-title", "Featured item")}<article class="spot">
<div class="spot-art"><a href="${esc(m.url.item(item.id))}" aria-hidden="true" tabindex="-1">${r.itemIcon(item, "r-sq", { lazy: false })}</a>${shinyLink}</div>
<div class="spot-body"><h3 class="spot-name"><a href="${esc(m.url.item(item.id))}">${esc(item.name)}</a></h3><div class="chips" style="margin-top:10px">${chips}</div>${effects}${makers}</div>
</article></section>`;
}

function guidesBlock(r) {
  const m = r.m;
  const slugs = (m.home?.data.guides ?? []).filter((s) => m.guides.has(s));
  if (!slugs.length) return "";
  const all = `<a class="sec-link" href="${esc(m.url.index("guides"))}">All guides</a>`;
  return `<section class="home-sec" aria-labelledby="guides-title">${sectionHead("guides-title", "Guides", all)}<div class="grid guides">${slugs.map((s) => guideCard(r, s)).join("")}</div></section>`;
}

function editBlock(r) {
  const m = r.m;
  return `<section class="home-sec" aria-labelledby="fix-title">${sectionHead("fix-title", "Edit this wiki")}<p class="sec-sub">Every page is a short text file in a public GitHub repository. Suggest a change, a moderator checks it, and the page updates. Stats come from the game, so you only write the words.</p><div class="actions" style="margin-top:14px"><a class="btn" href="${esc(`${SITE.repo}/tree/${SITE.branch}/games/${m.game}/pages`)}">Suggest an edit</a><a class="pill" href="${esc(m.url.contribute)}">How editing works</a></div></section>`;
}

export function renderHome(r) {
  const m = r.m;
  const s = m.settings;
  const count = m.has.items ? `Search ${fmtNumber(m.items.size)} items, tags and guides` : "Search items, tags and guides";
  const tries = (s.searchExamples ?? []).map((q) => `<button type="button" class="try-link" data-try="${esc(q)}">${esc(q)}</button>`).join("");
  const top = `<section class="home-top" aria-labelledby="home-title"><h1 class="title" id="home-title">${esc(m.name)} Wiki</h1>${s.lede ? `<p class="lede">${esc(s.lede)}</p>` : ""}${searchBox(m, { hero: true, id: "q", placeholder: count })}${tries ? `<div class="try" data-try-group><span>Try</span>${tries}</div>` : ""}${factsLine(r)}</section>`;
  const body = `<div class="wrap page">${[top, newlyAdded(r), browseCards(r), featuredItem(r), guidesBlock(r), editBlock(r)].join("\n")}</div>`;
  const description = s.description ?? s.lede ?? `The ${m.name} wiki.`;
  return gamePage(r, { title: `${m.name} Wiki`, description, path: m.url.home, body, home: true });
}

